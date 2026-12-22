// POST /api/afiliados/novedades/:id/anular  { motivo }  -> anula (no borra) y revierte el estado si aplica
export const prerender = false;
import { api, json, leerJson, idParam, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria } from '@/server/salud/auditoriaCms';
import { anularNovedadSchema } from '@/lib/validations/afiliado';
import { anularNovedad, getNovedad } from '@/server/repositories/novedadRepository';

export const POST = api(RECURSOS.afiliados, async (ctx, usuario, actor) => {
  const id = idParam(ctx.params['id']);
  const { motivo } = anularNovedadSchema.parse(await leerJson(ctx));
  const n = await getNovedad(id);
  const ok = n ? await anularNovedad(usuario, id, motivo) : false;
  if (!ok || !n) return json({ error: 'La novedad no existe o ya estaba anulada' }, 404);
  await registrarAuditoria(actor, {
    accion: 'cancel', tipoEntidad: 'novedad', idEntidad: id,
    resumen: `Anuló novedad "${n.tipo}" de ${n.tipoDocumento} ${n.numeroDocumento} – ${n.nombreCompleto}`,
    detalle: { afiliadoId: n.afiliadoId, fechaNovedad: n.fechaNovedad, motivo },
  });
  return json({ ok: true });
});
