// Exportar (xlsx / csv / json) e importar (xlsx / csv) la base de afiliados.
import ExcelJS from 'exceljs';
import { stx, ErrorNegocio, primera } from '@/server/db/saludDb';
import type { ResultadoImportacionDTO } from '@/lib/dto/afiliado';
import type { ImportarInput } from '@/lib/validations/afiliado';

export type Formato = 'xlsx' | 'csv' | 'json';
type Fila = Record<string, unknown>;

const TIPOS: Record<Formato, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8',
  json: 'application/json; charset=utf-8',
};

/** Convierte filas a un archivo descargable. */
export async function exportar(filas: Fila[], formato: Formato, nombre: string, hoja = 'Datos'): Promise<Response> {
  const fecha = new Date().toISOString().slice(0, 10);
  const archivo = `${nombre}_${fecha}.${formato}`;
  const cols = filas[0] ? Object.keys(filas[0]) : [];
  let cuerpo: BodyInit;

  if (formato === 'json') {
    cuerpo = JSON.stringify(filas, null, 2);
  } else if (formato === 'csv') {
    // ; y BOM para que Excel en español lo abra bien
    const esc = (v: unknown) => {
      const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
      return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    cuerpo = '﻿' + [cols.join(';'), ...filas.map((f) => cols.map((c) => esc(f[c])).join(';'))].join('\r\n');
  } else {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'CMS Salud';
    const ws = wb.addWorksheet(hoja, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c.toUpperCase(), key: c, width: Math.min(Math.max(c.length + 2, 12), 45) }));
    for (const f of filas) {
      ws.addRow(Object.fromEntries(cols.map((c) => {
        const v = f[c];
        if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return [c, new Date(v + 'T00:00:00Z')];
        return [c, v !== null && typeof v === 'object' ? JSON.stringify(v) : v];
      })));
    }
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E79' } };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: Math.max(cols.length, 1) } };
    cols.forEach((c, i) => { if (/^fecha/i.test(c)) ws.getColumn(i + 1).numFmt = 'dd/mm/yyyy'; });
    cuerpo = new Uint8Array(await wb.xlsx.writeBuffer() as ArrayBuffer);
  }
  return new Response(cuerpo, {
    headers: { 'Content-Type': TIPOS[formato], 'Content-Disposition': `attachment; filename="${archivo}"`,
               'Cache-Control': 'no-store' },
  });
}

// ---------------------------------------------------------------------------
// IMPORTACIÓN: mismo formato del Excel de la base (encabezados TIP_DOC_AF, DOC_AF, ...)
// ---------------------------------------------------------------------------
export const COLS = ['tip_doc_cot', 'doc_cot', 'tip_doc_af', 'doc_af', 'apell1', 'apell2', 'nomb1', 'nomb2',
  'fechanac', 'edad', 'sexo', 'tipo_afil', 'parentesco', 'desc_parentesco', 'dpto_aten', 'sitio_aten', 'mun_ate',
  'fecha_afil', 'expira', 'categoria', 'plan', 'div', 'dep_res', 'mun_res', 'direccion', 'telefono', 'email_2',
  'carnet', 'depen', 'mupen', 'empresa', 'estado', 'observacion', 'fecha_novedad'] as const;
const OBLIGATORIAS = ['tip_doc_af', 'doc_af', 'apell1', 'nomb1', 'empresa', 'estado'];
const FECHAS = new Set(['fechanac', 'fecha_afil', 'expira', 'fecha_novedad']);
const CEROS: Record<string, number> = { dep_res: 2, mun_res: 3, depen: 2, mupen: 3 };

const norm = (h: unknown) => String(h ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function valor(col: string, v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object' && v !== null && 'result' in v) v = (v as { result: unknown }).result;      // fórmulas
  if (typeof v === 'object' && v !== null && 'richText' in v)
    v = (v as { richText: { text: string }[] }).richText.map((t) => t.text).join('');
  if (FECHAS.has(col)) {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    const s = String(v).trim();
    const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);                                           // dd/mm/aaaa
    return m ? `${m[3]}-${(m[2] ?? '').padStart(2, '0')}-${(m[1] ?? '').padStart(2, '0')}` : s.toUpperCase() === 'NA' ? '' : s;
  }
  let s = String(v).trim();
  if (typeof v === 'number' && Number.isInteger(v)) s = String(v);
  const ceros = CEROS[col];
  if (ceros && /^\d+$/.test(s)) s = s.padStart(ceros, '0');
  return s;
}

/** CSV simple con comillas; detecta ; o , como separador. */
function leerCsv(texto: string): string[][] {
  texto = texto.replace(/^﻿/, '');
  const primeraLinea = texto.split(/\r?\n/, 1)[0] ?? '';
  const sep = (primeraLinea.match(/;/g)?.length ?? 0) > (primeraLinea.match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = []; let fila: string[] = []; let campo = ''; let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') comillas = false;
      else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

/** Lee el archivo y devuelve las filas en el orden de COLS (todo texto). */
export async function leerArchivo(file: File): Promise<{ filas: string[][]; numeros: number[] }> {
  let matriz: unknown[][];
  if (/\.csv$/i.test(file.name)) {
    matriz = leerCsv(await file.text());
  } else if (/\.xlsx$/i.test(file.name)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer() as ArrayBuffer);
    const ws = wb.worksheets[0];
    matriz = [];
    ws.eachRow({ includeEmpty: true }, (row: { values: unknown }) => {
      const vals = row.values as unknown[];                     // índice 1 = columna A
      matriz.push(vals.slice(1));
    });
  } else {
    throw new ErrorNegocio('Formato no soportado. Usa .xlsx o .csv');
  }
  const [enc, ...datos] = matriz;
  const encabezados = (enc ?? []).map(norm);
  const faltan = OBLIGATORIAS.filter((c) => !encabezados.includes(c));
  if (faltan.length) throw new ErrorNegocio(`Faltan columnas en el archivo: ${faltan.map((c) => c.toUpperCase()).join(', ')}`);
  const idx = COLS.map((c) => encabezados.indexOf(c));
  const filas: string[][] = []; const numeros: number[] = [];
  datos.forEach((r, i) => {
    if (!r || !r.some((v) => v != null && String(v).trim() !== '')) return;
    filas.push(COLS.map((c, k) => { const j = idx[k] ?? -1; return j >= 0 ? valor(c, r[j]) : ''; }));
    numeros.push(i + 2);                                          // fila real en Excel
  });
  return { filas, numeros };
}

/**
 * Carga la base. Todo en UNA transacción:
 *  - modo 'actualizar': crea los nuevos y actualiza los existentes.
 *  - modo 'reemplazar': borra afiliados y novedades y carga el archivo desde cero.
 * El archivo se lee y valida ANTES de borrar nada; si la carga falla, se revierte el borrado.
 */
export async function importarAfiliados(usuario: string, opciones: ImportarInput, file: File): Promise<ResultadoImportacionDTO> {
  const { lote, modo, motivo } = opciones;
  const { filas, numeros } = await leerArchivo(file);
  if (!filas.length) throw new ErrorNegocio('El archivo no tiene filas de datos.');
  return stx(usuario, async (c) => {
    let pacientesBorrados = 0; let novedadesBorradas = 0;
    if (modo === 'reemplazar') {
      const v = await c.query<{ pacientes_borrados: string; novedades_borradas: string }>(
        'SELECT * FROM clinica.fn_vaciar_base($1)', [`${motivo} (lote ${lote})`]);
      const borrado = primera(v.rows, 'resumen del borrado');
      pacientesBorrados = Number(borrado.pacientes_borrados);
      novedadesBorradas = Number(borrado.novedades_borradas);
    }
    await c.query('DELETE FROM staging.base_afiliados WHERE lote = $1', [lote]);
    const BLOQUE = 2000;
    for (let i = 0; i < filas.length; i += BLOQUE) {
      const parte = filas.slice(i, i + BLOQUE);
      await c.query(
        `INSERT INTO staging.base_afiliados (lote, fila, ${COLS.join(', ')})
         SELECT $1, * FROM unnest($2::int[], ${COLS.map((_, k) => `$${k + 3}::text[]`).join(', ')})`,
        [lote, numeros.slice(i, i + BLOQUE), ...COLS.map((_, k) => parte.map((f) => f[k]))]);
    }
    const r = await c.query<{ pacientes_nuevos: number; pacientes_actualizados: number; novedades_creadas: number; parametros_creados: number; filas_rechazadas: number }>(
      'SELECT * FROM clinica.fn_cargar_base_afiliados($1)', [lote]);
    await c.query('DELETE FROM staging.base_afiliados WHERE lote = $1', [lote]);   // no dejar copias
    const x = primera(r.rows, 'resultado de la carga');
    // Protección: nunca dejar la base vacía por un archivo inválido
    if (modo === 'reemplazar' && x.pacientes_nuevos === 0) {
      throw new ErrorNegocio('El archivo no produjo ningún afiliado válido. No se borró nada.');
    }
    return {
      lote, modo, pacientesBorrados, novedadesBorradas, filasLeidas: filas.length,
      pacientesNuevos: x.pacientes_nuevos, pacientesActualizados: x.pacientes_actualizados,
      novedadesCreadas: x.novedades_creadas, parametrosCreados: x.parametros_creados,
      filasRechazadas: x.filas_rechazadas,
    };
  });
}

/** Plantilla vacía con los encabezados esperados. */
export async function plantillaImportacion(): Promise<Response> {
  return exportar([Object.fromEntries(COLS.map((c) => [c.toUpperCase(), '']))], 'xlsx', 'plantilla_afiliados', 'Afiliados');
}
