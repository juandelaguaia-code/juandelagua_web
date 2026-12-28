/**
 * Entrada en Cloudflare Workers: el equivalente de deploy/server.mjs + deploy/blog-worker.mjs.
 * - fetch: reparte juandelagua.com y comunidad.juandelagua.com (deploy/hosts.mjs) y entrega el sitio.
 * - scheduled: cada 5 minutos avisa los artículos nuevos a IndexNow.
 */
import { handle } from '@astrojs/cloudflare/handler';
import { resolveHost } from './hosts.mjs';
import { notifyPosts, log } from './blog-notify.mjs';

type Env = Record<string, any>;
type Context = Parameters<typeof handle>[2];

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(request.url);
    const to = resolveHost({
      host: url.hostname, path: url.pathname, search: url.search,
      site: env.SITE_URL.replace(/\/$/, ''), communityHost: env.COMMUNITY_HOST,
    });
    if ('redirect' in to) return new Response(null, { status: 301, headers: { Location: to.redirect, 'Cache-Control': 'no-cache' } });
    // URLs sin barra final, igual que en EasyPanel: /ofertas/ → /ofertas
    if (request.method === 'GET' && /[^/]\/+$/.test(url.pathname)) {
      return new Response(null, { status: 301, headers: { Location: `/${url.pathname.replace(/^\/+|\/+$/g, '')}${url.search}` } });
    }

    url.pathname = to.path;
    const req = new Request(url, request);
    // Esta cabecera la pone solo el Worker: si viene de afuera se descarta
    if (to.community) req.headers.set('x-jda-community', '1');
    else req.headers.delete('x-jda-community');
    return handle(req as Parameters<typeof handle>[0], env as Parameters<typeof handle>[1], ctx);
  },

  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (!env.PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return log('faltan las claves de Supabase; no se ejecuta');
    await notifyPosts(env);
  },
};
