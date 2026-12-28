/**
 * Busca artículos que ya están en línea (publicados, o programados cuya hora llegó) y que aún no se han
 * avisado a IndexNow; los avisa y los marca. Lo ejecutan cada 5 minutos deploy/blog-worker.mjs (EasyPanel)
 * y el cron de deploy/worker.ts (Cloudflare).
 */
const INDEXNOW_KEY = 'be00d94565cbd280f46f4fb32256b237';

export const log = (msg) => console.log(`[blog-worker] ${msg}`);

/** @param {Record<string, any>} env variables de entorno (process.env o las del Worker) */
export async function notifyPosts(env) {
  const SITE = env.SITE_URL || 'https://juandelagua.com';
  const SUPABASE_URL = env.PUBLIC_SUPABASE_URL;
  const KEY = env.SUPABASE_SERVICE_ROLE_KEY;

  async function rest(path, init = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
    return res.status === 204 ? null : res.json();
  }

  const now = new Date().toISOString();
  const posts = await rest(
    `blog_posts?select=id,slug,series,blog_categories(slug)&status=in.(published,scheduled)&published_at=lte.${encodeURIComponent(now)}&indexnow_notified_at=is.null&limit=50`,
  );
  if (!posts.length) return;
  const urls = new Set([`${SITE}/blog`, `${SITE}/sitemap-blog.xml`]);
  for (const p of posts) {
    urls.add(`${SITE}/blog/${p.slug}`);
    if (p.blog_categories?.slug) urls.add(`${SITE}/blog/categoria/${p.blog_categories.slug}`);
    if (p.series) urls.add(`${SITE}/blog/serie/${p.series}`);
  }
  if (env.INDEXNOW_ENABLED !== 'false') {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: [...urls] }),
    });
    log(`${posts.length} artículo(s), ${urls.size} URLs → IndexNow HTTP ${res.status}`);
    if (!res.ok && res.status !== 202) return;
  }
  await rest(`blog_posts?id=in.(${posts.map((p) => p.id).join(',')})`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ indexnow_notified_at: new Date().toISOString() }),
  });
}
