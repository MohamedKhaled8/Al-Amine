import { AuthError } from './service.mjs';
import { DataService, seedContent } from './data.mjs';
import { ContentService } from './content.mjs';
import { handleContent, handlePublicContent } from './contentRoutes.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new AuthError(413, 'PAYLOAD_TOO_LARGE', 'الطلب كبير جدًا.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AuthError(400, 'INVALID_JSON', 'صيغة الطلب غير صالحة.'));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value);
  res.end(body);
}

function clientMeta(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : null) ||
    req.socket?.remoteAddress ||
    null;
  return { ip, userAgent: req.headers['user-agent'] ?? null };
}

function setSessionCookie(res, config, token, maxAgeSeconds) {
  const parts = [
    `${config.cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (config.cookieSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res, config) {
  const parts = [
    `${config.cookieName}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (config.cookieSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function assertTrustedRequest(req, config) {
  if (!MUTATING.has(String(req.method).toUpperCase())) return;
  const origin = req.headers.origin;
  if (!origin) return; // non-browser client (tools, server-to-server)
  try {
    const parsed = new URL(origin);
    const host = req.headers.host;
    if (parsed.host === host || parsed.origin === config.appOrigin) return;
  } catch {
    /* fall through */
  }
  throw new AuthError(403, 'CSRF_REJECTED', 'مصدر الطلب غير موثوق.');
}

/**
 * Creates a Connect-style middleware (works with Vite, Node's http server and
 * most reverse proxies). Only `/api/` paths are handled.
 */
export function createApiMiddleware({ service, config }) {
  const data = new DataService({ db: service.db, config });
  seedContent(data, config.root);
  const content = new ContentService({ db: service.db, files: data });

  return async function apiMiddleware(req, res, next) {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (!url.pathname.startsWith('/api/')) {
      if (typeof next === 'function') return next();
      return send(res, 404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
    }

    const method = String(req.method || 'GET').toUpperCase();
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const cookies = parseCookies(req.headers.cookie);
    let token = cookies[config.cookieName] || null;
    const meta = clientMeta(req);

    try {
      assertTrustedRequest(req, config);

      if (method === 'GET' && pathname === '/api/auth/health') {
        return send(res, 200, {
          ok: true,
          provider: 'local',
          time: new Date().toISOString(),
        });
      }

      // public: the student home reads its editable copy before anyone signs in
      const siteMatch = /^\/api\/site-content\/([A-Za-z0-9-]+)$/.exec(pathname);
      if (siteMatch && method === 'GET') {
        return send(res, 200, data.getSiteContent(siteMatch[1]));
      }

      const resolveProfile = async () =>
        (token ? await service.resolveSession(token, meta) : null)?.profile ?? null;
      if (await handlePublicContent({ content, method, pathname, url, resolveProfile, send, res })) return;

      if (method === 'GET' && pathname === '/api/auth/session') {
        const session = token ? await service.resolveSession(token, meta) : null;
        if (!session) {
          clearSessionCookie(res, config);
          return send(res, 401, {
            error: { code: 'UNAUTHORIZED', message: 'لا توجد جلسة نشطة.' },
          });
        }
        return send(res, 200, sessionPayload(session));
      }

      if (method === 'POST' && pathname === '/api/auth/register') {
        const body = await readBody(req);
        const result = await service.register(
          {
            fullName: body.fullName,
            email: body.email,
            password: body.password,
            phone: body.phone,
            guardianPhone: body.guardianPhone,
            accountType: body.accountType,
          },
          meta,
        );
        const seconds = Math.max(60, Math.round((Date.parse(result.expiresAt) - Date.now()) / 1000));
        setSessionCookie(res, config, result.token, seconds);
        return send(res, 201, sessionPayload(result));
      }

      if (method === 'POST' && pathname === '/api/auth/login') {
        const body = await readBody(req);
        const result = await service.login({ email: body.email, password: body.password }, meta);
        const seconds = Math.max(60, Math.round((Date.parse(result.expiresAt) - Date.now()) / 1000));
        setSessionCookie(res, config, result.token, seconds);
        return send(res, 200, {
          userId: result.profile.id,
          profile: result.profile,
          expiresAt: Date.parse(result.expiresAt),
        });
      }

      if (method === 'POST' && pathname === '/api/auth/logout') {
        await service.logout(token, meta);
        clearSessionCookie(res, config);
        return send(res, 200, { ok: true });
      }

      if (method === 'POST' && pathname === '/api/auth/password/forgot') {
        const body = await readBody(req);
        const result = await service.requestPasswordReset(body.email, meta);
        return send(res, 200, {
          ok: true,
          message: 'إذا كان البريد مسجلًا فسيتم إرسال رابط إعادة التعيين.',
          ...(result ?? {}),
        });
      }

      if (method === 'POST' && pathname === '/api/auth/password/reset') {
        const body = await readBody(req);
        await service.resetPassword({ token: body.token, password: body.password }, meta);
        clearSessionCookie(res, config);
        return send(res, 200, { ok: true });
      }

      if (method === 'POST' && pathname === '/api/auth/email/verify') {
        const body = await readBody(req);
        const result = await service.verifyEmail({ token: body.token }, meta);
        return send(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/auth/email/resend') {
        const body = await readBody(req);
        const session = token ? await service.resolveSession(token, meta) : null;
        const result = await service.resendVerification(
          { email: body.email, userId: session?.profile.id },
          meta,
        );
        return send(res, 200, { ok: true, ...result });
      }

      // Everything below requires an authenticated session.
      const session = token ? await service.resolveSession(token, meta) : null;
      if (!session) {
        clearSessionCookie(res, config);
        return send(res, 401, {
          error: { code: 'UNAUTHORIZED', message: 'يرجى تسجيل الدخول أولًا.' },
        });
      }
      const userId = session.profile.id;

      if (
        await handleContent({ content, method, pathname, url, profile: session.profile, readBody, req, send, res })
      ) {
        return;
      }

      if (method === 'POST' && pathname === '/api/auth/password/change') {
        const body = await readBody(req);
        const result = await service.changePassword(
          {
            userId,
            currentToken: token,
            currentPassword: body.currentPassword,
            newPassword: body.newPassword,
          },
          meta,
        );
        clearSessionCookie(res, config);
        return send(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/auth/email/change') {
        const body = await readBody(req);
        const result = await service.requestEmailChange(
          { userId, currentPassword: body.currentPassword, newEmail: body.newEmail },
          meta,
        );
        return send(res, 200, { ok: true, ...result });
      }

      if (method === 'PATCH' && pathname === '/api/auth/profile') {
        const body = await readBody(req);
        const profile = await service.updateProfile(
          { userId, fullName: body.fullName, phone: body.phone },
          meta,
        );
        return send(res, 200, { profile });
      }

      if (method === 'GET' && pathname === '/api/admin/users') {
        const users = await service.listUsers(userId);
        return send(res, 200, { users });
      }

      const roleMatch = /^\/api\/admin\/users\/([^/]+)\/role$/.exec(pathname);
      if (roleMatch && method === 'PATCH') {
        const body = await readBody(req);
        const profile = await service.setUserRole(
          { actorId: userId, targetId: decodeURIComponent(roleMatch[1]), role: body.role },
          meta,
        );
        return send(res, 200, { profile });
      }

      const statusMatch = /^\/api\/admin\/users\/([^/]+)\/status$/.exec(pathname);
      if (statusMatch && method === 'PATCH') {
        const body = await readBody(req);
        const profile = await service.setUserStatus(
          { actorId: userId, targetId: decodeURIComponent(statusMatch[1]), status: body.status },
          meta,
        );
        return send(res, 200, { profile });
      }

      if (siteMatch && method === 'PUT') {
        const body = await readBody(req, 256 * 1024);
        return send(res, 200, data.saveSiteContent(session.profile, siteMatch[1], body?.data));
      }

      // ---------------------------------------------------------- shared data
      if (method === 'GET' && pathname === '/api/data/version') {
        return send(res, 200, { version: data.version() });
      }

      if (method === 'GET' && pathname === '/api/data') {
        return send(res, 200, data.snapshot(session.profile));
      }

      const collectionMatch = /^\/api\/data\/([A-Za-z]+)(?:\/([^/]+))?$/.exec(pathname);
      if (collectionMatch) {
        const name = collectionMatch[1];
        const id = collectionMatch[2] ? decodeURIComponent(collectionMatch[2]) : null;
        if (method === 'DELETE' && id) {
          const removed = data.remove(session.profile, name, id);
          return send(res, 200, { ok: removed, version: data.version() });
        }
        if ((method === 'PUT' && id) || (method === 'POST' && !id)) {
          const body = await readBody(req, 4 * 1024 * 1024);
          if (Array.isArray(body)) {
            const rows = data.upsertMany(session.profile, name, body);
            return send(res, 200, { rows, version: data.version() });
          }
          const row = data.upsert(session.profile, name, id ? { ...body, id } : body);
          return send(res, 200, { row, version: data.version() });
        }
      }

      if (method === 'POST' && pathname === '/api/files') {
        const fileName = decodeURIComponent(String(req.headers['x-file-name'] || 'file'));
        const folder = req.headers['x-folder']
          ? decodeURIComponent(String(req.headers['x-folder']))
          : null;
        const file = await data.saveUpload(session.profile, req, {
          fileName,
          mime: req.headers['content-type'],
          folder,
        });
        return send(res, 201, file);
      }

      const fileMatch = /^\/api\/files\/([0-9a-f-]{36})$/.exec(pathname);
      if (fileMatch && (method === 'GET' || method === 'HEAD')) {
        return data.sendFile(req, res, fileMatch[1]);
      }

      if (method === 'GET' && pathname === '/api/admin/audit') {
        const logs = await service.listAudit(userId, url.searchParams.get('limit'));
        return send(res, 200, { logs });
      }

      return send(res, 404, {
        error: { code: 'NOT_FOUND', message: 'المسار المطلوب غير موجود.' },
      });
    } catch (error) {
      if (error instanceof AuthError) {
        const headers = error.status === 429 ? { 'Retry-After': '900' } : {};
        return send(
          res,
          error.status,
          { error: { code: error.code, message: error.message, details: error.details } },
          headers,
        );
      }
      console.error('[alamin-auth] Unhandled API error:', error);
      return send(res, 500, {
        error: { code: 'INTERNAL_ERROR', message: 'حدث خطأ غير متوقع. يرجى المحاولة لاحقًا.' },
      });
    }
  };
}

function sessionPayload(session) {
  return {
    userId: session.profile.id,
    profile: session.profile,
    expiresAt: Date.parse(session.expiresAt),
  };
}
