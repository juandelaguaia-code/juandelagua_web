/**
 * Tareas programadas del blog (corre en segundo plano en el contenedor, ver Dockerfile).
 *
 * Cada 5 minutos busca artículos que ya están en línea (publicados, o programados cuya hora llegó)
 * y que aún no se han avisado a IndexNow; los avisa y los marca. Así un artículo programado para
 * el lunes a las 09:00 aparece solo, entra al sitemap (que se genera al vuelo) y llega a Bing.
 *
 * Necesita PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Si faltan, no hace nada.
 * Si algo falla, solo lo registra en el log: nunca detiene la web.
 */
import { notifyPosts, log } from './blog-notify.mjs';

const EVERY_MS = 5 * 60 * 1000;

if (!process.env.PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  log('sin PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY; no se ejecuta');
} else {
  const run = () => notifyPosts(process.env).catch((e) => log(`error: ${e instanceof Error ? e.message : e}`));
  setTimeout(run, 60 * 1000);
  setInterval(run, EVERY_MS);
}
