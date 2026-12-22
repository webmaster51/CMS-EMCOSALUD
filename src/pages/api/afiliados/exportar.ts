// GET /api/afiliados/exportar?recurso=afiliados|novedades|parametros|plantilla&formato=xlsx|csv|json&<filtros>
export const prerender = false;
import { api, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria, MODULOS } from '@/server/salud/auditoriaCms';
import { exportar, plantillaImportacion, type Formato } from '@/server/salud/archivos';
import { afiliadoListSchema, novedadListSchema } from '@/lib/validations/afiliado';
import { listAfiliadosExport } from '@/server/repositories/afiliadoRepository';
import { listNovedadesExport } from '@/server/repositories/novedadRepository';
import { listParametrosExport } from '@/server/repositories/parametroSaludRepository';

const NOMBRES = { afiliados: 'afiliados', novedades: 'novedades', parametros: 'parámetros' } as const;

export const GET = api(RECURSOS.afiliados, async (ctx, _usuario, actor) => {
  const sp = Object.fromEntries(ctx.url.searchParams);
  const f = sp['formato'];
  const formato: Formato = f === 'csv' || f === 'json' ? f : 'xlsx';
  if (sp['recurso'] === 'plantilla') return plantillaImportacion();

  const r = sp['recurso'];
  const recurso = r === 'novedades' || r === 'parametros' ? r : 'afiliados';
  const filas = recurso === 'novedades' ? await listNovedadesExport(novedadListSchema.parse(sp))
    : recurso === 'parametros' ? await listParametrosExport(sp['tipo'] ?? '')
    : await listAfiliadosExport(afiliadoListSchema.parse(sp));

  // Exportar datos de salud queda registrado (quién descargó qué y con qué filtros)
  const { formato: _f, recurso: _r, ...filtros } = sp;
  await registrarAuditoria(actor, {
    modulo: recurso === 'parametros' ? MODULOS.parametros : MODULOS.afiliados,
    accion: 'export', tipoEntidad: recurso === 'parametros' ? 'parametro' : recurso === 'novedades' ? 'novedad' : 'afiliado',
    resumen: `Exportó ${NOMBRES[recurso]} a ${formato.toUpperCase()} (${filas.length.toLocaleString('es-CO')} registros)`,
    detalle: { formato, registros: filas.length, filtros },
  });
  const hoja = recurso === 'novedades' ? 'Novedades' : recurso === 'parametros' ? 'Parametros' : 'Afiliados';
  return exportar(filas, formato, recurso, hoja);
});
