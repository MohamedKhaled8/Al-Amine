import { createApiMiddleware } from './api.mjs';
import { readConfig } from './config.mjs';
import { createAuthService } from './service.mjs';

/**
 * Mounts the local auth API on Vite's dev and preview servers. The database and
 * the initial administrator are created lazily on the first `/api/` request so
 * that `vite build` never touches runtime data.
 */
export function localAuthPlugin(options = {}) {
  const root = options.root || process.cwd();
  let middlewarePromise = null;

  const setup = () => {
    if (!middlewarePromise) {
      middlewarePromise = createAuthService({ root }).then(({ service, config }) =>
        createApiMiddleware({ service, config }),
      );
    }
    return middlewarePromise;
  };

  const mount = (server) => {
    server.middlewares.use((req, res, next) => {
      if (!String(req.url || '').startsWith('/api/')) return next();
      setup()
        .then((middleware) => middleware(req, res, next))
        .catch((error) => {
          console.error('[alamin-auth] Failed to initialise local auth backend:', error);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          res.end(
            JSON.stringify({
              error: {
                code: 'AUTH_BACKEND_UNAVAILABLE',
                message: 'تعذر تشغيل خدمة المصادقة المحلية.',
              },
            }),
          );
        });
    });
  };

  return {
    name: 'alamin-local-auth',
    configureServer: mount,
    configurePreviewServer: mount,
  };
}
