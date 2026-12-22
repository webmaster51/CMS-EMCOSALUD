// GET /api/afiliados/:id   -> detalle
// PUT /api/afiliados/:id   -> actualizar
export const prerender = false;
import { api, json, leerJson, idParam, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria, camposCambiados } from '@/server/salud/auditoriaCms';
import { afiliadoSchema } from '@/lib/validations/afiliado';
import { getAfiliado, updateAfiliado } from '@/server/repositories/afiliadoRepository';

export const GET = api(RECURSOS.afiliados, async (ctx) => {
  const a = await getAfiliado(idParam(ctx.params['id']));
  return a ? json(a) : json({ error: 'Afiliado no encontrado' }, 404);
});

export const PUT = api(RECURSOS.afiliados, async (ctx, usuario, actor) => {
  const id = idParam(ctx.params['id']);
  const d = afiliadoSchema.parse(await leerJson(ctx));
  const antes = await getAfiliado(id);
  if (!antes) return json({ error: 'Afiliado no encontrado' }, 404);
  await updateAfiliado(usuario, id, d);
  const despues = await getAfiliado(id);
  const cambios = despues ? camposCambiados(antes.form as never, despues.form as never) : [];
  if (cambios.length) {
    await registrarAuditoria(actor, {
      accion: 'update', tipoEntidad: 'afiliado', idEntidad: id,
      resumen: `Editó afiliado ${antes.estado.tipoDocumento} ${antes.estado.numeroDocumento} – ${antes.estado.nombreCompleto}`,
      detalle: {
        campos: cambios,
        ...(antes.estado.estadoAfiliacion !== despues?.estado.estadoAfiliacion
          ? { estado: { antes: antes.estado.estadoAfiliacion, despues: despues?.estado.estadoAfiliacion } } : {}),
      },
    });
  }
  return json(despues);
});
