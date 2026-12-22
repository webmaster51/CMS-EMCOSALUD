// GET  /api/afiliados?q=&convenio=&estado=&sitio=&derechos=&page=&pageSize=   -> listado paginado
// POST /api/afiliados                                                          -> crear
export const prerender = false;
import { api, json, leerJson, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria } from '@/server/salud/auditoriaCms';
import { afiliadoListSchema, afiliadoSchema } from '@/lib/validations/afiliado';
import { listAfiliadosPaged, createAfiliado, getAfiliado } from '@/server/repositories/afiliadoRepository';

export const GET = api(RECURSOS.afiliados, async (ctx) =>
  json(await listAfiliadosPaged(afiliadoListSchema.parse(Object.fromEntries(ctx.url.searchParams)))));

export const POST = api(RECURSOS.afiliados, async (ctx, usuario, actor) => {
  const d = afiliadoSchema.parse(await leerJson(ctx));
  const id = await createAfiliado(usuario, d);
  const a = await getAfiliado(id);
  await registrarAuditoria(actor, {
    accion: 'create', tipoEntidad: 'afiliado', idEntidad: id,
    resumen: `Creó afiliado ${a?.estado.tipoDocumento ?? ''} ${d.numeroDocumento} – ${a?.estado.nombreCompleto ?? ''}`.trim(),
    detalle: { convenio: a?.estado.convenio, estado: a?.estado.estadoAfiliacion },
  });
  return json({ id }, 201);
});
