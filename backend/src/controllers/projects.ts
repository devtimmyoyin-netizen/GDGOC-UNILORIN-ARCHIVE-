import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import pool from '../config/db.js';
import { ValidationError } from '../error.js';
import { projectSchema } from '../validators/project.js';
import { detectType, type FileKind } from '../uploads/fileType.js';
import { saveFile, deleteFile } from '../storage/storage.js';

type UploadedFiles = Record<string, Express.Multer.File[]>;

const MB = 1024 * 1024;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const blankToUndefined = (value: unknown): string | undefined => {
  const trimmed = text(value).trim();
  return trimmed === '' ? undefined : trimmed;
};

export async function createProject(req: Request, res: Response): Promise<void> {
  const files = (req.files ?? {}) as UploadedFiles;
  const tempPaths = Object.values(files).flat().map((file) => file.path);
  const savedKeys: string[] = [];

  try {
    // Honeypot: real users never see this field, so only bots fill it.
    if (text(req.body.website) !== '') {
      res.status(201).json({ id: null });
      return;
    }

    const fields: Record<string, string> = {};

    // 1. Text fields
    let members: unknown;
    try {
      members = JSON.parse(text(req.body.members) || '[]');
    } catch {
      fields.members = 'Team members could not be read';
    }

    const parsed = projectSchema.safeParse({
      name: text(req.body.name),
      teamName: text(req.body.teamName),
      programme: text(req.body.programme),
      year: text(req.body.year),
      description: text(req.body.description),
      githubUrl: blankToUndefined(req.body.githubUrl),
      liveUrl: blankToUndefined(req.body.liveUrl),
      members,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.');
        fields[key] ??= issue.message;
      }
    }

    // 2. Files
    const checkImage = async (file: Express.Multer.File, field: string): Promise<FileKind | null> => {
      if (file.size > 5 * MB) {
        fields[field] = 'Image must be 5 MB or smaller';
        return null;
      }
      const kind = await detectType(file.path);
      if (kind !== 'jpg' && kind !== 'png') {
        fields[field] = 'Must be a JPG or PNG image';
        return null;
      }
      return kind;
    };

    const cover = files.cover?.[0];
    let coverKind: FileKind | null = null;
    if (!cover) {
      fields.cover = 'Cover image is required';
    } else {
      coverKind = await checkImage(cover, 'cover');
    }

    const extraImages: { file: Express.Multer.File; kind: FileKind }[] = [];
    for (const [index, file] of (files.images ?? []).entries()) {
      const kind = await checkImage(file, `images.${index}`);
      if (kind) extraImages.push({ file, kind });
    }

    const appFile = files.appFile?.[0];
    let appExt: 'apk' | 'zip' | null = null;
    if (appFile) {
      const kind = await detectType(appFile.path);
      const extension = path.extname(appFile.originalname).toLowerCase();
      if (kind !== 'zip' || (extension !== '.apk' && extension !== '.zip')) {
        fields.appFile = 'App file must be an APK or ZIP';
      } else {
        appExt = extension === '.apk' ? 'apk' : 'zip';
      }
    }

    // 3. At least one of GitHub link, live link, app file
    if (!blankToUndefined(req.body.githubUrl) && !blankToUndefined(req.body.liveUrl) && !appFile) {
      fields.links = 'Provide a GitHub link, a live link, or an app file';
    }

    if (!parsed.success || !cover || !coverKind || Object.keys(fields).length > 0) {
      throw new ValidationError(fields);
    }

        // 4. Programme must be one from the list; use the list's exact spelling
    const submittedProgramme = text(req.body.programme).trim();
    let programmeName: string | null = null;
    if (submittedProgramme) {
      const { rows } = await pool.query<{ name: string }>(
        'SELECT name FROM programmes WHERE lower(name) = lower($1)',
        [submittedProgramme],
      );
      if (rows[0]) {
        programmeName = rows[0].name;
      } else {
        fields.programme ??= 'Choose a programme from the list';
      }
    }

    // 5. Store files, then write to the database
    const coverKey = `covers/${randomUUID()}.${coverKind}`;
    await saveFile(cover.path, coverKey);
    savedKeys.push(coverKey);

    const imageKeys: string[] = [];
    for (const { file, kind } of extraImages) {
      const key = `images/${randomUUID()}.${kind}`;
      await saveFile(file.path, key);
      savedKeys.push(key);
      imageKeys.push(key);
    }

    let appKey: string | null = null;
    if (appFile && appExt) {
      appKey = `apps/${randomUUID()}.${appExt}`;
      await saveFile(appFile.path, appKey);
      savedKeys.push(appKey);
    }

    const data = parsed.data;
    const builderNames = data.members.map((member) => member.fullName);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO projects
           (name, team_name, programme, year, description, builders,
            github_url, live_url, app_file_key, cover_image_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          data.name, data.teamName, programmeName ?? data.programme, data.year, data.description,
          builderNames, data.githubUrl ?? null, data.liveUrl ?? null, appKey, coverKey,
        ],
      );
      const projectId = rows[0].id;

      for (const [index, key] of imageKeys.entries()) {
        await client.query(
          'INSERT INTO project_images (project_id, storage_key, position) VALUES ($1, $2, $3)',
          [projectId, key, index + 1],
        );
      }

      for (const member of data.members) {
        await client.query(
          `INSERT INTO team_members (project_id, full_name, email, phone, whatsapp, role)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [projectId, member.fullName, member.email, member.phone, member.whatsapp, member.role],
        );
      }

      await client.query('COMMIT');
      res.status(201).json({ id: projectId });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    // Nothing saved: remove any file we already stored.
    await Promise.all(savedKeys.map((key) => deleteFile(key)));
    throw err;
  } finally {
    // Always clear multer's temporary files.
    await Promise.all(tempPaths.map((tempPath) => rm(tempPath, { force: true })));
  }
}