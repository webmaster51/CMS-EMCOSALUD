// GET  /api/parametros-salud/:tipo   -> valores del catálogo + opciones del catálogo padre
// POST /api/parametros-salud/:tipo   -> crear o actualizar un valor (con id = actualizar)
export const prerender = false;
import { api, json, leerJson, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria, MODULOS } from '@/server/salud/auditoriaCms';
import { parametroSchema } from '@/lib/validations/afiliado';
import { getTipo, listParametros, saveParametro, getCatalogos } from '@/server/repositories/parametroSaludRepository';

async function detalle(codigo: string) {
  const tipo = await getTipo(codigo);
  if (!tipo) return null;
  const [valores, padres] = await Promise.all([
    listParametros(tipo.id),
    tipo.tipoPadreCodigo ? getCatalogos([tipo.tipoPadreCodigo]).then((c) => c[tipo.tipoPadreCodigo!] ?? []) : Promise.resolve([]),
  ]);
  return { tipo, valores, padres };
}

export const GET = api(RECURSOS.parametros, async (ctx) => {
  const d = await detalle(ctx.params['tipo'] ?? '');
  return d ? json(d) : json({ error: 'Catálogo no encontrado' }, 404);
});

export const POST = api(RECURSOS.parametros, async (ctx, usuario, actor) => {
  const tipo = await getTipo(ctx.params['tipo'] ?? '');
  if (!tipo) return json({ error: 'Catálogo no encontrado' }, 404);
  const d = parametroSchema.parse(await leerJson(ctx));
  const antes = d.id ? (await listParametros(tipo.id)).find((v) => v.id === d.id) : undefined;
  const id = await saveParametro(usuario, tipo.id, d);
  await registrarAuditoria(actor, {
    modulo: MODULOS.parametros, accion: d.id ? 'update' : 'create', tipoEntidad: 'parametro', idEntidad: id,
    resumen: `${d.id ? 'Editó' : 'Creó'} el valor "${d.nombre}" (${d.codigo}) del catálogo ${tipo.nombre}`,
    detalle: antes ? {
      antes: { codigo: antes.codigo, nombre: antes.nombre, activo: antes.activo, metadata: antes.metadata },
      despues: { codigo: d.codigo, nombre: d.nombre, activo: d.activo, metadata: d.metadata },
    } : { metadata: d.metadata },
  });
  return json(await detalle(tipo.codigo));
});
