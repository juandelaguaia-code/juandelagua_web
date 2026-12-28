/**
 * Qué hacer con cada petición según el dominio. Lo usan los dos despliegues:
 * deploy/server.mjs (EasyPanel) y deploy/worker.ts (Cloudflare).
 */

// Rutas que funcionan igual en los dos dominios
const SHARED = [/^\/_astro\//, /^\/api\//, /^\/auth\//, /^\/(entrar|registro|recuperar|restablecer|salir)$/, /^\/cuenta(\/|$)/,
  /^\/(favicon\.svg|apple-touch-icon\.png|og\.jpg|robots\.txt|[0-9a-f]{32}\.txt)$/];
// Secciones propias de la comunidad (en el subdominio van sin el prefijo /comunidad)
const COMMUNITY = /^\/($|ingreso|feed|p\/|cursos|calendario|miembros|ranking|u\/|notificaciones|admin|recursos)/;

/**
 * @param {{ host: string, path: string, search: string, site: string, communityHost: string }} r
 * @returns {{ redirect: string } | { path: string, community: boolean }}
 */
export function resolveHost({ host, path, search, site, communityHost }) {
  const prefixed = path === '/comunidad' || path.startsWith('/comunidad/');
  const unprefixed = path.slice('/comunidad'.length) || '/';
  if (host === communityHost) {
    // Links antiguos con prefijo: /comunidad/feed → /feed
    if (prefixed) return { redirect: unprefixed + search };
    if (SHARED.some((r) => r.test(path))) return { path, community: true };
    if (!COMMUNITY.test(path)) return { redirect: site + path + search };
    return { path: path === '/' ? '/comunidad' : `/comunidad${path}`, community: true };
  }
  const main = new URL(site).host;
  if (prefixed && (host === main || host === `www.${main}`)) return { redirect: `https://${communityHost}${unprefixed}${search}` };
  return { path, community: false };
}
