/**
 * Configuración del despliegue en Cloudflare Workers (ver README → "Desplegar en Cloudflare").
 * EasyPanel no usa este archivo: allá manda el Dockerfile.
 */
import { existsSync } from 'node:fs';
import { bindings, defineConfig, triggers } from 'cf/config';

// Para probar en tu PC con .dev.vars hay que declarar los secretos; en Cloudflare no (ver abajo).
const localSecrets = existsSync('.dev.vars')
  ? { PUBLIC_SUPABASE_URL: bindings.secret(), PUBLIC_SUPABASE_ANON_KEY: bindings.secret(), SUPABASE_SERVICE_ROLE_KEY: bindings.secret() }
  : {};

export default defineConfig({
  worker: {
    name: 'juandelagua-web',
    compatibilityDate: '2026-12-01',
    entrypoint: './deploy/worker.ts',

    // Paso final de la migración: al descomentar esto y desplegar, Cloudflare pasa a atender el dominio
    // en lugar del VPS. Hacerlo solo cuando la versión de prueba (*.workers.dev) esté revisada.
    // domains: ['juandelagua.com', 'www.juandelagua.com', 'comunidad.juandelagua.com'],

    assets: {
      // /ofertas entrega ofertas.html (URLs sin .html ni barra final)
      htmlHandling: 'drop-trailing-slash',
      // El Worker decide según el dominio (principal o comunidad), salvo en archivos pesados,
      // que son iguales en ambos y se entregan directo.
      runWorkerFirst: ['/*', '!/_astro/*', '!/videos/*', '!/fondo/*'],
    },
    env: {
      ASSETS: bindings.assets(),
      SITE_URL: bindings.text('https://juandelagua.com'),
      COMMUNITY_HOST: bindings.text('comunidad.juandelagua.com'),
      // Cambiar a 'true' si Google está activo en Supabase
      AUTH_GOOGLE: bindings.text('false'),
      INDEXNOW_ENABLED: bindings.text('true'),
      // PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (y PUBLIC_TURNSTILE_SITE_KEY)
      // se cargan en Cloudflare como tipo "Secret", nunca aquí (el repo es público). No se declaran con
      // bindings.secret() porque el primer despliegue desde GitHub fallaría: aún no hay dónde cargarlas.
      ...localSecrets,
    },
    // Aviso a IndexNow de los artículos programados (deploy/blog-worker.mjs en EasyPanel)
    triggers: [triggers.scheduled({ schedule: '*/5 * * * *' })],
    observability: { enabled: true },
  },
});
