/**
 * Servidor de producción: el mismo contenedor atiende dos dominios.
 *
 *   juandelagua.com            → sitio principal (y /comunidad/* redirige al subdominio)
 *   comunidad.juandelagua.com  → la comunidad: "/feed" se sirve desde las rutas internas "/comunidad/feed"
 *
 * Las cuentas (/entrar, /registro, /cuenta, /auth/*) y la API funcionan en ambos dominios y la sesión
 * se comparte (cookies con dominio .juandelagua.com, ver src/lib/supabase.ts).
 * Cualquier otra página del sitio principal pedida en el subdominio redirige al dominio principal.
 */
process.env.ASTRO_NODE_AUTOSTART = 'disabled';
const { handler } = await import('../dist/server/entry.mjs');
import http from 'node:http';
import fs from 'node:fs';
import compression from 'compression';
import { resolveHost } from './hosts.mjs';

const PORT = Number(process.env.PORT ?? 4321);
const HOST = process.env.HOST ?? '0.0.0.0';
const SITE = (process.env.SITE_URL ?? 'https://juandelagua.com').replace(/\/$/, '');
const COMMUNITY_HOST = process.env.COMMUNITY_HOST ?? 'comunidad.juandelagua.com';

// Con build.format 'file', una página con subpáginas (p. ej. /ofertas y /ofertas/webs) genera ofertas.html
// y la carpeta ofertas/. El servidor estático de Astro ve la carpeta y responde 404: aquí se sirve el .html.
const CLIENT = new URL('../dist/client/', import.meta.url);
const pageWithFolder = (path) => {
  if (!/^\/[a-z0-9/_-]+$/i.test(path)) return false;
  try { return fs.statSync(new URL(`.${path}`, CLIENT)).isDirectory() && fs.existsSync(new URL(`.${path}.html`, CLIENT)); }
  catch { return false; }
};

const redirect = (res, location, status = 301) => { res.writeHead(status, { Location: location, 'Cache-Control': 'no-cache' }); res.end(); };

// Compresión (brotli o gzip según el navegador) de HTML, CSS, JS, JSON y SVG: cada página viaja ~4 veces más liviana.
// Las imágenes y fuentes ya vienen comprimidas y se envían tal cual.
const compress = compression({ threshold: 1024 });

// Caché del navegador. Los archivos de /_astro llevan un hash en el nombre (si cambian, cambia el nombre):
// se guardan un año sin volver a preguntar. Videos y fondo de mar: una semana (al reemplazarlos se les
// cambia el nombre, p. ej. gran-ola-2.mp4). Solo en respuestas correctas: un 404 nunca queda guardado.
const CACHE = [
  [/^\/_astro\//, 'public, max-age=31536000, immutable'],
  [/^\/(videos|fondo)\//, 'public, max-age=604800'],
];
function cacheHeaders(req, res) {
  const path = (req.url ?? '/').split('?')[0];
  const cc = CACHE.find(([r]) => r.test(path))?.[1];
  if (!cc) return;
  const writeHead = res.writeHead.bind(res);
  res.writeHead = (status, ...rest) => {
    if (status === 200 || status === 206 || status === 304) res.setHeader('Cache-Control', cc);
    return writeHead(status, ...rest);
  };
}

const server = http.createServer((req, res) => compress(req, res, () => { cacheHeaders(req, res); route(req, res); }));

function route(req, res) {
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim().split(':')[0].toLowerCase();
  const url = new URL(req.url ?? '/', 'http://x');
  const path = url.pathname;

  const to = resolveHost({ host, path, search: url.search, site: SITE, communityHost: COMMUNITY_HOST });
  if ('redirect' in to) return redirect(res, to.redirect);
  if (to.community) {
    if (to.path !== path) req.url = to.path + url.search;
    req.headers['x-jda-community'] = '1';
  } else {
    delete req.headers['x-jda-community'];
    if (pageWithFolder(path)) req.url = `${path}.html${url.search}`;
  }
  handler(req, res);
}

server.listen(PORT, HOST, () => console.log(`[server] escuchando en http://${HOST}:${PORT} (comunidad: ${COMMUNITY_HOST})`));
