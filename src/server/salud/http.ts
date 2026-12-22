// Utilidades para los endpoints /api/afiliados y /api/parametros-salud
import type { APIContext } from 'astro';
import { ZodError } from 'zod';
import { requireResource } from '@/lib/auth/session';
import { ErrorNegocio, mensajeErrorDb } from '@/server/db/saludDb';
import type { Resource } from '@/server/auth/permissions';
import { actorDe, type Actor } from '@/server/salud/auditoriaCms';

/** Recursos de permisos (regístralos donde registras 'certificados'). */
export const RECURSOS = {
  afiliados: 'afiliados',                  // ver, buscar, crear, editar, novedades, exportar
  importar: 'afiliados-importar',          // carga masiva de la base
  parametros: 'parametros-salud',          // catálogos y reglas
} as const satisfies Record<string, Resource>;

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export function idParam(v: string | undefined): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorNegocio('Identificador inválido');
  return n;
}

export async function leerJson(ctx: APIContext): Promise<unknown> {
  try { return await ctx.request.json(); } catch { throw new ErrorNegocio('Cuerpo JSON inválido'); }
}

/** usuario: texto para la bitácora de salud-db · actor: para la auditoría del CMS (userId, IP). */
type Handler = (ctx: APIContext, usuario: string, actor: Actor) => Promise<Response>;

/** Envuelve un endpoint: permisos + manejo uniforme de errores. */
export function api(recurso: Resource, fn: Handler) {
  return async (ctx: APIContext): Promise<Response> => {
    try {
      const session = await requireResource(ctx as unknown as Parameters<typeof requireResource>[0], recurso);
      if (session instanceof Response) return session;
      const actor = actorDe(ctx, session);
      return await fn(ctx, actor.usuario, actor);
    } catch (e) {
      if (e instanceof Response) return e;
      if (e instanceof ZodError) {
        return json({ error: 'Revisa los datos marcados', fieldErrors: e.flatten().fieldErrors }, 400);
      }
      if (e instanceof ErrorNegocio) return json({ error: e.message }, 400);
      const code = String((e as { code?: string })?.code ?? '');
      if (code.startsWith('23')) return json({ error: mensajeErrorDb(e) }, 409);
      if (code.startsWith('22')) return json({ error: mensajeErrorDb(e) }, 400);
      if (code === 'P0001') return json({ error: (e as Error).message }, 400);   // RAISE de la BD
      console.error('[afiliados]', e);
      return json({ error: code === 'ECONNREFUSED' || code === 'ENOTFOUND' ? mensajeErrorDb(e) : 'Error inesperado del servidor' }, 500);
    }
  };
}

/** ¿La sesión tiene el recurso? (para mostrar u ocultar botones). Ajusta si tu auth tiene algo como hasResource(). */
export async function tieneRecurso(ctx: unknown, recurso: Resource): Promise<boolean> {
  try {
    const s = await requireResource(ctx as Parameters<typeof requireResource>[0], recurso);
    return !(s instanceof Response);
  } catch {
    return false;
  }
}
