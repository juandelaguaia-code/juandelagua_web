/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    supabase: import('@supabase/supabase-js').SupabaseClient | null;
    user: import('@supabase/supabase-js').User | null;
    profile: import('./lib/types').Profile | null;
    /** La petición llegó por comunidad.juandelagua.com (ver deploy/hosts.mjs) */
    community: boolean;
    /** Solo en Cloudflare: permite terminar tareas después de responder */
    cfContext?: { waitUntil(promise: Promise<unknown>): void };
  }
}
