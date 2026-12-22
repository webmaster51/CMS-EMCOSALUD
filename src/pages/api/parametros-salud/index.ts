// GET  /api/parametros-salud          -> tipos (catálogos)
// POST /api/parametros-salud          -> crear tipo
export const prerender = false;
import { api, json, leerJson, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria, MODULOS } from '@/server/salud/auditoriaCms';
import { tipoParametroSchema } from '@/lib/validations/afiliado';
import { listTipos, createTipo } from '@/server/repositories/parametroSaludRepository';

export const GET = api(RECURSOS.parametros, async () => json(await listTipos()));

export const POST = api(RECURSOS.parametros, async (ctx, usuario, actor) => {
  const d = tipoParametroSchema.parse(await leerJson(ctx));
  const id = await createTipo(usuario, d);
  await registrarAuditoria(actor, {
    modulo: MODULOS.parametros, accion: 'create', tipoEntidad: 'tipo_parametro', idEntidad: id,
    resumen: `Creó el catálogo "${d.nombre}" (${d.codigo})`,
  });
  return json(await listTipos(), 201);
});
