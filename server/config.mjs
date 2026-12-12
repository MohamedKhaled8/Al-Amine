import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads a .env file without adding a dependency. Values already present in the
 * process environment always win (Vite / CI / hosting configuration).
 */
export function loadEnvFile(root = process.cwd()) {
  const file = path.join(root, '.env');
  if (!fs.existsSync(file)) return;
  const raw = fs.readFileSync(file, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    let value = rawValue;
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

export function readConfig(root = process.cwd()) {
  const env = process.env;
  const isProduction = env.NODE_ENV === 'production';
  const secretsDir = env.ALAMIN_SECRETS_DIR
    ? path.resolve(env.ALAMIN_SECRETS_DIR)
    : path.join(root, '.secrets');
  return {
    root,
    appName: env.AUTH_APP_NAME || 'مجمع الأمين',
    secretsDir,
    outboxDir: path.join(secretsDir, 'mail-outbox'),
    databasePath: env.ALAMIN_AUTH_DB
      ? path.resolve(env.ALAMIN_AUTH_DB)
      : path.join(root, '.data', 'auth.sqlite'),
    /** Session lifetime in minutes (7 days). */
    sessionMinutes: positiveInt(env.AUTH_SESSION_MINUTES, 60 * 24 * 7),
    /** Development links are never exposed in production. */
    exposeDevLinks:
      env.AUTH_EXPOSE_DEV_LINKS === '0'
        ? false
        : env.AUTH_EXPOSE_DEV_LINKS === '1' || !isProduction,
    cookieName: env.AUTH_COOKIE_NAME || 'alamin_session',
    cookieSecure: env.AUTH_COOKIE_SECURE === '1' || isProduction,
    isProduction,
    adminEmail: (env.AUTH_ADMIN_EMAIL || 'admin@alamin.edu').trim().toLowerCase(),
    appOrigin: (env.AUTH_APP_ORIGIN || env.VITE_APP_ORIGIN || 'http://localhost:5173').replace(
      /\/$/,
      '',
    ),
    supabaseUrl: (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim(),
    supabaseAnonKey: (env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '').trim(),
    supabaseServiceRoleKey: (
      env.SUPABASE_SERVICE_ROLE_KEY ||
      env.SUPABASE_SERVICE_KEY ||
      ''
    ).trim(),
  };
}

function positiveInt(raw, fallback) {
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
