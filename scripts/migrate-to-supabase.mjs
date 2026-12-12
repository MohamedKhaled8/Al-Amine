#!/usr/bin/env node
/**
 * Copies the local live data to Supabase (run once, safe to re-run).
 *
 *   npm run data:to-supabase              copy everything
 *   npm run data:to-supabase -- --dry-run only report what would be copied
 *
 * - Every record in `.data/auth.sqlite` → `public.app_records`
 *   (students, teachers, attendance, payments, library, reciters, …).
 * - Every uploaded file in `.data/uploads` → the public `library` Storage bucket,
 *   and every `/api/files/<id>` link inside the records is rewritten to its new
 *   public URL (sheikh photos, recitation audio, covers).
 *
 * Needs VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env, and migration
 * 0004 applied. Local data is only read, never changed. Accounts are not copied:
 * passwords are hashed differently; create staff accounts on Supabase instead
 * (`npm run auth:provision-admin` creates the first administrator).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@supabase/supabase-js';

import { loadEnvFile, readConfig } from '../server/config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(root);
const config = readConfig(root);
const dryRun = process.argv.includes('--dry-run');
const BUCKET = 'library';
const BATCH = 500;

if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
  fail('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.');
}
if (!fs.existsSync(config.databasePath)) fail(`No local database at ${config.databasePath}`);

const local = new DatabaseSync(config.databasePath, { readOnly: true });
const hasTable = (name) =>
  Boolean(local.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
if (!hasTable('records')) fail('The local database has no live records yet — nothing to copy.');

const records = local.prepare('SELECT collection, id, data, created_at, updated_at FROM records').all();
const files = hasTable('files') ? local.prepare('SELECT * FROM files').all() : [];
const uploadsDir = path.join(path.dirname(config.databasePath), 'uploads');

const byCollection = records.reduce((acc, r) => ({ ...acc, [r.collection]: (acc[r.collection] ?? 0) + 1 }), {});
const used = new Set(records.flatMap((r) => (r.data.match(/\/api\/files\/[0-9a-f-]{36}/g) ?? []).map((u) => u.slice(11))));
const toUpload = files.filter((f) => used.has(f.id));

console.log(`Local data: ${records.length} records`, byCollection);
console.log(`Files: ${toUpload.length} in use (${files.length - toUpload.length} unused, skipped)`);
if (dryRun) {
  console.log('\nDry run — nothing was copied.');
  process.exit(0);
}

const supabase = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// ---------------------------------------------------------------- files
const urlOf = new Map();
let uploaded = 0;
for (const f of toUpload) {
  const abs = path.join(uploadsDir, f.rel_path);
  if (!fs.existsSync(abs)) {
    console.warn(`  ! missing on disk, link left as is: ${f.original_name}`);
    continue;
  }
  const objectPath = `${safe(f.folder || 'misc')}/${f.rel_path.replace(/\\/g, '/')}`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(objectPath, fs.readFileSync(abs), { contentType: f.mime, upsert: true, cacheControl: '31536000' });
  if (error) {
    const hint = /maximum allowed size|too large/i.test(error.message)
      ? ' (larger than the Storage file size limit — Free plan allows 50 MB per file)'
      : /Bucket not found/i.test(error.message)
        ? ' (apply migration 0004 first)'
        : '';
    console.warn(`  ! could not upload ${f.original_name}: ${error.message}${hint}`);
    continue;
  }
  urlOf.set(f.id, supabase.storage.from(BUCKET).getPublicUrl(objectPath).data.publicUrl);
  uploaded += 1;
  process.stdout.write(`\r  uploaded ${uploaded}/${toUpload.length}`);
}
if (toUpload.length) process.stdout.write('\n');

// -------------------------------------------------------------- records
const rows = records.map((r) => {
  const text = r.data.replace(/\/api\/files\/([0-9a-f-]{36})/g, (link, id) => urlOf.get(id) ?? link);
  const data = JSON.parse(text);
  return { collection: r.collection, id: r.id, data: { ...data, id: r.id }, created_at: r.created_at, updated_at: r.updated_at };
});

let copied = 0;
for (let i = 0; i < rows.length; i += BATCH) {
  const { error } = await supabase.from('app_records').upsert(rows.slice(i, i + BATCH), { onConflict: 'collection,id' });
  if (error) {
    const hint = /app_records|schema cache|does not exist/i.test(error.message) ? ' (apply migration 0004 first)' : '';
    fail(`Could not copy records: ${error.message}${hint}`);
  }
  copied += Math.min(BATCH, rows.length - i);
}

console.log(`\nDone: ${copied} records and ${uploaded} files copied to Supabase.`);
const leftLinks = rows.filter((r) => JSON.stringify(r.data).includes('/api/files/')).length;
if (leftLinks) console.warn(`${leftLinks} record(s) still point at local files that could not be uploaded (see warnings above).`);

function safe(value) {
  return String(value).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'misc';
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
