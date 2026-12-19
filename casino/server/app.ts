import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import compress from '@fastify/compress';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ZodError } from 'zod';
import type { DB } from './db.js';
import { AppError } from './errors.js';
import { authRoutes } from './routes/auth.js';
import { gameRoutes } from './routes/games.js';
import { walletRoutes } from './routes/wallet.js';
import { rgRoutes } from './routes/rg.js';
import { adminRoutes } from './routes/admin.js';
import { config } from './config.js';

export async function buildApp(db: DB, opts: { logger?: boolean; staticDir?: string } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false, trustProxy: config.trustProxy > 0 ? (_addr: string, hop: number) => hop < config.trustProxy : false, bodyLimit: 64 * 1024 });

  await app.register(compress, { threshold: 1024 });
  await app.register(cookie);
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:'], styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"], connectSrc: ["'self'"], fontSrc: ["'self'", 'data:'],
      },
    },
  });
  await app.register(rateLimit, { max: 600, timeWindow: '1 minute' });

  // CSRF-suoja: muuttavat pyynnöt vaativat JSONin ja oman otsakkeen (ristiinsivustopyynnöt eivät voi asettaa sitä ilman CORSia).
  app.addHook('onRequest', async (req) => {
    if (req.url.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (req.headers['x-requested-with'] !== 'forge') throw new AppError(403, 'CSRF', 'Pyyntö hylättiin');
    }
  });

  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof AppError) return reply.status(err.statusCode).send({ error: err.code, message: err.message });
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'VALIDATION', message: err.issues[0]?.message ?? 'Virheellinen syöte' });
    }
    if (err.statusCode === 429) return reply.status(429).send({ error: 'RATE_LIMIT', message: 'Liian monta pyyntöä, hetki...' });
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ error: 'BAD_REQUEST', message: 'Virheellinen pyyntö' });
    req.log.error(err);
    return reply.status(500).send({ error: 'INTERNAL', message: 'Odottamaton virhe. Yritä uudelleen.' });
  });

  await app.register(async (api) => {
    authRoutes(api, db);
    gameRoutes(api, db);
    walletRoutes(api, db);
    rgRoutes(api, db);
    adminRoutes(api, db);
  }, { prefix: '/api' });

  app.get('/healthz', async () => ({ ok: true, mode: config.moneyMode }));
  app.get('/robots.txt', async (_req, reply) => {
    reply.type('text/plain');
    return config.noIndex ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nDisallow: /api/\nDisallow: /admin\n';
  });
  if (config.noIndex) app.addHook('onSend', async (_req, reply) => { reply.header('x-robots-tag', 'noindex, nofollow'); });

  const staticDir = opts.staticDir ?? resolve('dist/web');
  if (existsSync(staticDir)) {
    await app.register(fastifyStatic, {
      root: staticDir,
      wildcard: false,
      // Tiedostonimissä on sisältötiiviste, joten ne voi välimuistittaa pysyvästi; index.html aina tuoreena.
      setHeaders: (reply, path) => {
        reply.header('cache-control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
    // SPA: tuntemattomat polut palauttavat index.html:n
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Ei löytynyt' });
      return reply.sendFile('index.html');
    });
  }
  return app;
}
