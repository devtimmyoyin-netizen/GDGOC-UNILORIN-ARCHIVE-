import type { Request, Response } from 'express';
import { z } from 'zod';
import pool from '../config/db.js';
import { ValidationError } from '../error.js';
import { publicUrl } from '../storage/storage.js';
import { listQuerySchema } from '../validators/query.js';

const sortColumns = {
  newest: 'p.created_at',
  name: 'lower(p.name)',
  team: 'lower(p.team_name)',
  year: 'p.year',
} as const;

const defaultOrder = {
  newest: 'desc',
  name: 'asc',
  team: 'asc',
  year: 'desc',
} as const;

const searchFilter = `
  ($1::text IS NULL
   OR p.name ILIKE $1
   OR p.team_name ILIKE $1
   OR p.programme ILIKE $1
   OR EXISTS (SELECT 1 FROM unnest(p.builders) AS b WHERE b ILIKE $1)
   OR EXISTS (
     SELECT 1 FROM team_members m
     WHERE m.project_id = p.id AND m.full_name ILIKE $1
   ))
`;

interface ListRow {
  id: string;
  name: string;
  team_name: string;
  programme: string;
  year: number;
  cover_image_key: string;
  created_at: Date;
}

export async function listProjects(req: Request, res: Response): Promise<void> {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fields[issue.path.join('.')] ??= issue.message;
    }
    throw new ValidationError(fields);
  }

  const { q, sort, page, limit } = parsed.data;
  const direction = (parsed.data.order ?? defaultOrder[sort]) === 'asc' ? 'ASC' : 'DESC';
  const orderBy = `${sortColumns[sort]} ${direction}, p.id`;

  const pattern = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null;
  const offset = (page - 1) * limit;

  const [list, count] = await Promise.all([
    pool.query<ListRow>(
      `SELECT p.id, p.name, p.team_name, p.programme, p.year, p.cover_image_key, p.created_at
       FROM projects p
       WHERE ${searchFilter}
       ORDER BY ${orderBy}
       LIMIT $2 OFFSET $3`,
      [pattern, limit, offset],
    ),
    pool.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM projects p WHERE ${searchFilter}`,
      [pattern],
    ),
  ]);

  const total = count.rows[0].total;

  res.json({
    data: list.rows.map((row) => ({
      id: row.id,
      name: row.name,
      teamName: row.team_name,
      programme: row.programme,
      year: row.year,
      coverImageUrl: publicUrl(row.cover_image_key),
      createdAt: row.created_at,
    })),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
}

const idSchema = z.string().uuid();

export async function getProject(req: Request, res: Response): Promise<void> {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  const [project, images, members] = await Promise.all([
    pool.query(
      `SELECT id, name, team_name, programme, year, description, builders,
              github_url, live_url, app_file_key, cover_image_key, created_at
       FROM projects WHERE id = $1`,
      [id.data],
    ),
    pool.query(
      'SELECT storage_key FROM project_images WHERE project_id = $1 ORDER BY position',
      [id.data],
    ),
    pool.query<{ full_name: string }>(
      'SELECT full_name FROM team_members WHERE project_id = $1 ORDER BY full_name',
      [id.data],
    ),
  ]);

  const row = project.rows[0];
  if (!row) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } });
    return;
  }

  res.json({
    id: row.id,
    name: row.name,
    teamName: row.team_name,
    programme: row.programme,
    year: row.year,
    description: row.description,
    builders: row.builders,
    githubUrl: row.github_url,
    liveUrl: row.live_url,
    appFileUrl: row.app_file_key ? publicUrl(row.app_file_key) : null,
    coverImageUrl: publicUrl(row.cover_image_key),
    images: images.rows.map((image) => publicUrl(image.storage_key)),
    members: members.rows.map((member) => ({ fullName: member.full_name })),
    createdAt: row.created_at,
  });
}

// const defaultProgrammes = ['Builders Jam', 'Hackathon', 'Webinar', 'Training', 'Workshop'];

export async function listProgrammes(_req: Request, res: Response): Promise<void> {
  const { rows } = await pool.query<{ name: string }>(
    'SELECT name FROM programmes ORDER BY lower(name)',
  );
  res.json({ data: rows.map((row) => row.name) });
}