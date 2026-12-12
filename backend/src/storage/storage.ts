import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

// Root of the local upload folder served at /uploads by app.ts.
// Resolved from the working directory: scripts run from backend/.
export const uploadsRoot = path.resolve('uploads');

const supabaseEnabled = Boolean(env.supabaseUrl && env.supabaseServiceKey);

let client: SupabaseClient | null | undefined;

function supabaseClient(): SupabaseClient | null {
  if (!supabaseEnabled) return null;
  if (client === undefined) {
    client = createClient(env.supabaseUrl as string, env.supabaseServiceKey as string, {
      auth: { persistSession: false },
    });
  }
  return client;
}

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.zip': 'application/zip',
  '.apk': 'application/vnd.android.package-archive',
};

function contentTypeFor(key: string): string {
  return CONTENT_TYPES[path.extname(key).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Stores a file under `key` (for example `covers/<uuid>.jpg`).
 * Uses Supabase Storage when SUPABASE_URL and SUPABASE_SERVICE_KEY are set,
 * otherwise writes to the local uploads folder.
 * The local file at `localPath` is never modified or removed here.
 */
export async function saveFile(localPath: string, key: string): Promise<void> {
  const supabase = supabaseClient();
  if (supabase) {
    const { error } = await supabase.storage
      .from(env.supabaseBucket)
      .upload(key, await readFile(localPath), { upsert: false, contentType: contentTypeFor(key) });
    if (error) {
      throw new Error(`File storage upload failed for ${key}: ${error.message}`);
    }
    return;
  }

  const destination = path.join(uploadsRoot, key);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(localPath, destination);
}

/**
 * Removes a stored file. Missing files are not an error, so cleanup after a
 * failed request is always safe.
 */
export async function deleteFile(key: string): Promise<void> {
  const supabase = supabaseClient();
  if (supabase) {
    const { error } = await supabase.storage.from(env.supabaseBucket).remove([key]);
    if (error) {
      throw new Error(`File storage delete failed for ${key}: ${error.message}`);
    }
    return;
  }

  await rm(path.join(uploadsRoot, key), { force: true });
}

/**
 * Public URL for a stored file. Always absolute, so the frontend never builds
 * upload URLs itself.
 */
export function publicUrl(key: string): string {
  const supabase = supabaseClient();
  if (supabase) {
    const { data } = supabase.storage.from(env.supabaseBucket).getPublicUrl(key);
    return data.publicUrl;
  }

  const base = env.publicUrl.replace(/\/+$/, '');
  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return `${base}/uploads/${encodedKey}`;
}
