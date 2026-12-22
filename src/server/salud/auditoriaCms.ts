// Registra las acciones del módulo de afiliados en la auditoría general del CMS
// (tabla audit_logs de cms_emcosalud), para que se vean en /admin/auditoria.
// El detalle campo por campo sigue en la ficha del afiliado (bitácora de salud-db).
import type { APIContext } from 'astro';
import { db } from '@/lib/db/client';
import { auditLogs } from '@/lib/db/schema';

/** Quién hace la acción (sale de la sesión de requireResource). */
export interface Actor {
  userId: string | null;
  usuario: string;     // texto para la bitácora de salud-db (correo o nombre)
  ip: string | null;
}

export const MODULOS = { afiliados: 'afiliados', parametros: 'parametros-salud' } as const;

/** Acciones (aparecen en el filtro "Acción" de Auditoría). */
export type AccionAuditoria = 'create' | 'update' | 'cancel' | 'import' | 'replace' | 'export';

export function actorDe(ctx: APIContext, session: unknown): Actor {
  const s = session as Record<string, any> | null | undefined;
  const l = ctx.locals as Record<string, any> | undefined;
  const u = s?.['user'] ?? l?.['user'] ?? l?.['session']?.user ?? s;
  // X-Real-IP lo pone Nginx Proxy Manager; en X-Forwarded-For el confiable es el último valor
  const fwd = ctx.request.headers.get('x-forwarded-for')?.split(',').map((x) => x.trim()).filter(Boolean);
  let ip: string | null = ctx.request.headers.get('x-real-ip')?.trim() || fwd?.[fwd.length - 1] || null;
  if (!ip) { try { ip = ctx.clientAddress ?? null; } catch { ip = null; } }
  return {
    userId: u?.id != null ? String(u.id) : null,
    usuario: String(u?.email ?? u?.username ?? u?.name ?? u?.id ?? 'cms').slice(0, 120),
    ip,
  };
}

export interface EntradaAuditoria {
  modulo?: string;
  accion: AccionAuditoria;
  tipoEntidad: 'afiliado' | 'novedad' | 'base_afiliados' | 'parametro' | 'tipo_parametro';
  idEntidad?: string | number | null;
  resumen: string;
  detalle?: Record<string, unknown>;
}

/**
 * Guarda el registro en la auditoría del CMS.
 * Nunca hace fallar la operación: si no se puede registrar, lo deja en el log del servidor.
 */
export async function registrarAuditoria(actor: Actor, e: EntradaAuditoria): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: actor.userId,
      module: e.modulo ?? MODULOS.afiliados,
      action: e.accion,
      entityType: e.tipoEntidad,
      entityId: e.idEntidad != null ? String(e.idEntidad) : null,
      summary: e.resumen.slice(0, 500),
      metadata: e.detalle ?? null,
      ip: actor.ip,
    });
  } catch (err) {
    console.error('[afiliados] no se pudo registrar en auditoría', err);
  }
}

/** Nombres legibles de los campos del afiliado (para el detalle de "Editó afiliado"). */
const ETIQUETAS: Record<string, string> = {
  tipoDocumentoId: 'Tipo de documento', numeroDocumento: 'Documento', primerNombre: 'Primer nombre',
  segundoNombre: 'Segundo nombre', primerApellido: 'Primer apellido', segundoApellido: 'Segundo apellido',
  fechaNacimiento: 'Fecha de nacimiento', sexoId: 'Sexo', convenioId: 'Convenio', tipoAfiliadoId: 'Tipo de afiliado',
  parentescoId: 'Parentesco', cotizanteTipoDocumentoId: 'Tipo doc. cotizante', cotizanteNumeroDocumento: 'Documento cotizante',
  categoriaId: 'Categoría', planId: 'Plan', sitioAtencionId: 'Sitio de atención', fechaAfiliacion: 'Fecha de afiliación',
  fechaExpiracion: 'Fecha de expiración', estadoAfiliacionId: 'Estado de afiliación', telefonos: 'Teléfonos',
  email: 'Correo', direccion: 'Dirección', carnet: 'Carnet', metadata: 'Datos adicionales',
};

/** Lista de campos que cambiaron entre dos versiones del formulario. */
export function camposCambiados(antes: Record<string, unknown>, despues: Record<string, unknown>): string[] {
  return Object.keys(ETIQUETAS).filter((k) => JSON.stringify(antes[k] ?? null) !== JSON.stringify(despues[k] ?? null))
    .map((k) => ETIQUETAS[k] ?? k);
}
