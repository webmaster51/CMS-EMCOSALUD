// POST /api/afiliados/importar  (multipart)
//   archivo=.xlsx|.csv, lote=TEXTO, modo=actualizar|reemplazar,
//   confirmacion=REEMPLAZAR y motivo=TEXTO (obligatorios si modo=reemplazar)
export const prerender = false;
import { api, json, RECURSOS } from '@/server/salud/http';
import { registrarAuditoria } from '@/server/salud/auditoriaCms';
import { importarAfiliados } from '@/server/salud/archivos';
import { importarSchema } from '@/lib/validations/afiliado';
import { ErrorNegocio } from '@/server/db/saludDb';

const MAX_MB = 25;
const n = (x: number) => x.toLocaleString('es-CO');

export const POST = api(RECURSOS.importar, async (ctx, usuario, actor) => {
  const fd = await ctx.request.formData();
  const archivo = fd.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) throw new ErrorNegocio('Selecciona un archivo .xlsx o .csv');
  if (archivo.size > MAX_MB * 1024 * 1024) throw new ErrorNegocio(`El archivo supera ${MAX_MB} MB`);
  const opciones = importarSchema.parse({
    lote: fd.get('lote') ?? '', modo: fd.get('modo') ?? 'actualizar',
    confirmacion: fd.get('confirmacion') ?? '', motivo: fd.get('motivo') ?? '',
  });
  const r = await importarAfiliados(usuario, opciones, archivo);
  const reemplazo = r.modo === 'reemplazar';
  await registrarAuditoria(actor, {
    accion: reemplazo ? 'replace' : 'import', tipoEntidad: 'base_afiliados', idEntidad: r.lote,
    resumen: reemplazo
      ? `Reemplazó la base de afiliados (lote ${r.lote}): ${n(r.pacientesBorrados)} borrados, ${n(r.pacientesNuevos)} cargados, ${n(r.filasRechazadas)} rechazados`
      : `Actualizó la base de afiliados (lote ${r.lote}): ${n(r.pacientesNuevos)} nuevos, ${n(r.pacientesActualizados)} actualizados, ${n(r.filasRechazadas)} rechazados`,
    detalle: { archivo: archivo.name, tamanoKb: Math.round(archivo.size / 1024), ...(reemplazo ? { motivo: opciones.motivo } : {}), resultado: r },
  });
  return json(r);
});
