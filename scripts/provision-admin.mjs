#!/usr/bin/env node
/**
 * Idempotently provisions the initial administrator.
 *
 * - When Supabase is configured with a service-role key, uses the trusted
 *   server-side Admin API.
 * - Otherwise provisions the built-in local auth database (SQLite).
 *
 * Credentials are written once to `.secrets/initial-admin-credentials.txt`
 * (git-ignored). Existing administrators and credential files are preserved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadEnvFile, readConfig } from '../server/config.mjs';
import { generatePassword, isValidEmail, normalizeEmail, nowIso, uuid, validatePassword } from '../server/security.mjs';
import { writeCredentialsFile } from '../server/service.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(root);
const config = readConfig(root);

ensureSecretsIgnored(root);

const useSupabase = Boolean(config.supabaseUrl && config.supabaseServiceRoleKey);

if (useSupabase) {
  await provisionSupabase();
} else {
  await provisionLocal();
}

async function provisionLocal() {
  const { createAuthService } = await import('../server/service.mjs');
  const { service, db } = await createAuthService({ root, config, autoProvision: false });
  try {
    const result = await service.ensureInitialAdmin();
    if (result.created) {
      printReport({
        provider: 'local SQLite (.data/auth.sqlite)',
        email: result.email,
        password: result.password,
        credentialsPath: result.credentialsPath,
      });
    } else {
      printExisting(result.email, 'local SQLite (.data/auth.sqlite)');
    }
  } finally {
    db.close();
  }
}

async function provisionSupabase() {
  const { createClient } = await import('@supabase/supabase-js');
  const admin = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const existing = await admin
    .from('profiles')
    .select('id, email, role')
    .in('role', ['super_admin', 'admin'])
    .limit(1);
  if (existing.error) {
    throw new Error(
      `Could not read profiles (${existing.error.message}). Apply supabase/migrations before provisioning.`,
    );
  }
  if (existing.data && existing.data.length > 0) {
    printExisting(existing.data[0].email, 'Supabase Auth');
    return;
  }

  const credentialsPath = path.join(config.secretsDir, 'initial-admin-credentials.txt');
  const stored = readExistingCredentials(credentialsPath);
  let email = stored?.email || config.adminEmail;
  let password = stored?.password || generatePassword(32);
  if (!isValidEmail(email)) email = config.adminEmail;
  if (validatePassword(password)) password = generatePassword(32);

  const taken = await isEmailTaken(admin, email);
  if (taken) {
    const domain = email.split('@')[1] || 'alamin.edu';
    email = `admin.${uuid().replace(/-/g, '').slice(0, 10)}@${domain}`;
  }

  const created = await admin.auth.admin.createUser({
    email: normalizeEmail(email),
    password,
    email_confirm: true,
    user_metadata: { full_name: 'مدير النظام' },
  });
  if (created.error || !created.data.user) {
    throw new Error(`Could not create the administrator account: ${created.error?.message ?? 'unknown error'}`);
  }

  const userId = created.data.user.id;
  await waitForProfile(admin, userId);

  const promoted = await admin
    .from('profiles')
    .update({ role: 'admin', status: 'active', full_name: 'مدير النظام', email: normalizeEmail(email) })
    .eq('id', userId)
    .select('id')
    .maybeSingle();
  if (promoted.error) {
    throw new Error(`Administrator created but role assignment failed: ${promoted.error.message}`);
  }
  if (!promoted.data) {
    throw new Error(
      'Administrator created but its profile is missing. Apply supabase/migrations/0001 and 0003, then retry.',
    );
  }

  await admin.from('audit_logs').insert({
    actor_id: null,
    action: 'admin.provisioned',
    entity_type: 'users',
    entity_id: userId,
    new_values: { email: normalizeEmail(email), role: 'admin' },
  });

  const filePath = writeCredentialsFile(
    { ...config, supabaseServiceRoleKey: config.supabaseServiceRoleKey },
    { email: normalizeEmail(email), password, created: nowIso() },
  );
  printReport({
    provider: 'Supabase Auth',
    email: normalizeEmail(email),
    password,
    credentialsPath: filePath,
  });
}

async function isEmailTaken(admin, email) {
  let page = 1;
  for (;;) {
    const list = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (list.error) throw new Error(`Could not list auth users: ${list.error.message}`);
    if (list.data.users.some((user) => user.email?.toLowerCase() === email.toLowerCase())) return true;
    if (list.data.users.length < 200) return false;
    page += 1;
  }
}

async function waitForProfile(admin, userId) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const result = await admin.from('profiles').select('id').eq('id', userId).maybeSingle();
    if (result.data) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

function readExistingCredentials(file) {
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    const email = /^\s*(?:Login Email|Email|البريد)\s*:\s*(\S+)\s*$/im.exec(raw)?.[1];
    const password = /^\s*(?:Password|كلمة المرور)\s*:\s*(\S+)\s*$/im.exec(raw)?.[1];
    if (!email || !password) return null;
    return { email: normalizeEmail(email), password };
  } catch {
    return null;
  }
}

function ensureSecretsIgnored(base) {
  const file = path.join(base, '.gitignore');
  let raw = '';
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    raw = '';
  }
  const lines = raw.split(/\r?\n/);
  const additions = [];
  for (const entry of ['.secrets/', '.data/']) {
    if (!lines.some((line) => line.trim() === entry || line.trim() === entry.replace(/\/$/, ''))) {
      additions.push(entry);
    }
  }
  if (additions.length > 0) {
    const suffix = raw.length > 0 && !raw.endsWith('\n') ? '\n' : '';
    fs.writeFileSync(file, `${raw}${suffix}\n# Private auth data (never commit)\n${additions.join('\n')}\n`);
    console.info(`[alamin-auth] Added ${additions.join(', ')} to .gitignore`);
  }
}

function printReport({ provider, email, credentialsPath }) {
  console.info('');
  console.info('==================================================================');
  console.info('  Initial administrator created successfully');
  console.info('==================================================================');
  console.info(`  Provider : ${provider}`);
  console.info(`  Email    : ${email}`);
  console.info(`  Password : stored in the credentials file (not printed)`);
  console.info(`  Saved to : ${credentialsPath}`);
  console.info('');
  console.info('  This login identity belongs to the configured auth provider.');
  console.info('  No SMTP provider is configured in this workspace, so the address');
  console.info('  is not a deliverable mailbox unless one is configured later.');
  console.info('  Open the credentials file, then change the password after sign-in.');
  console.info('==================================================================');
  console.info('');
}

function printExisting(email, provider) {
  console.info('');
  console.info('An administrator already exists — nothing was created or changed.');
  console.info(`  Provider : ${provider}`);
  console.info(`  Email    : ${email ?? '(unknown)'}`);
  console.info(`  Credentials file: ${path.join(config.secretsDir, 'initial-admin-credentials.txt')}`);
  console.info('Existing credentials were preserved and were NOT overwritten.');
  console.info('');
}
