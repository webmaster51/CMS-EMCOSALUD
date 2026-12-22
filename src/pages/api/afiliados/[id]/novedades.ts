// GET  /api/afiliados/:id/novedades   -> novedades del afiliado
// POST /api/afiliados/:id/novedades   -> registrar novedad (puede cambiar el estado del afiliado)
export const prerender = false;
import { api, json, leerJson, idParam, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria } from '@/server/salud/auditoriaCms';
import { novedadSchema } from '@/lib/validations/afiliado';
import { listNovedadesAfiliado, createNovedad } from '@/server/repositories/novedadRepository';
import { getAfiliado } from '@/server/repositories/afiliadoRepository';

export const GET = api(RECURSOS.afiliados, async (ctx) =>
  json(await listNovedadesAfiliado(idParam(ctx.params['id']))));

export const POST = api(RECURSOS.afiliados, async (ctx, usuario, actor) => {
  const id = idParam(ctx.params['id']);
  const d = novedadSchema.parse(await leerJson(ctx));
  const antes = await getAfiliado(id);
  if (!antes) return json({ error: 'Afiliado no encontrado' }, 404);
  const novedadId = await createNovedad(usuario, id, d);
  // devuelve novedades y estado actualizados para refrescar la ficha
  const [novedades, afiliado] = await Promise.all([listNovedadesAfiliado(id), getAfiliado(id)]);
  const nueva = novedades.find((n) => n.id === novedadId);
  const cambioEstado = antes.estado.estadoAfiliacion !== afiliado?.estado.estadoAfiliacion;
  await registrarAuditoria(actor, {
    accion: 'create', tipoEntidad: 'novedad', idEntidad: novedadId,
    resumen: `Registró novedad "${nueva?.tipo ?? ''}" a ${antes.estado.tipoDocumento} ${antes.estado.numeroDocumento} – ${antes.estado.nombreCompleto}`
      + (cambioEstado ? ` (estado: ${antes.estado.estadoAfiliacion} → ${afiliado?.estado.estadoAfiliacion})` : ''),
    detalle: { afiliadoId: id, fechaNovedad: d.fechaNovedad, descripcion: d.descripcion, soporte: d.soporte },
  });
  return json({ novedades, estado: afiliado?.estado, form: afiliado?.form }, 201);
});
