import { sq, stx, primera } from '@/server/db/saludDb';
import type { NovedadInput, NovedadListParams } from '@/lib/validations/afiliado';
import type { NovedadDTO, PagedResult } from '@/lib/dto/afiliado';

const SELECT = `
  SELECT n.id, n.paciente_id AS "afiliadoId", td.codigo AS "tipoDocumento", p.numero_documento AS "numeroDocumento",
         concat_ws(' ', p.primer_nombre, p.segundo_nombre, p.primer_apellido, p.segundo_apellido) AS "nombreCompleto",
         tn.nombre AS tipo, tn.codigo AS "tipoCodigo", en.codigo AS estado, cv.nombre AS convenio,
         n.fecha_novedad AS "fechaNovedad", n.fecha_reporte AS "fechaReporte", n.descripcion,
         n.metadata ->> 'soporte' AS soporte, n.metadata ->> 'motivo_anulacion' AS "motivoAnulacion",
         n.creado_por AS "creadoPor", to_char(n.creado_en, 'YYYY-MM-DD HH24:MI') AS "creadoEn"
    FROM clinica.novedad n
    JOIN clinica.paciente p   ON p.id  = n.paciente_id
    JOIN clinica.parametro td ON td.id = p.tipo_documento_id
    JOIN clinica.parametro tn ON tn.id = n.tipo_novedad_id
    JOIN clinica.parametro en ON en.id = n.estado_novedad_id
    JOIN clinica.parametro cv ON cv.id = n.convenio_id`;

export async function getNovedad(id: number): Promise<NovedadDTO | null> {
  const [n] = await sq<NovedadDTO>(`${SELECT} WHERE n.id = $1`, [id]);
  return n ?? null;
}

export function listNovedadesAfiliado(afiliadoId: number): Promise<NovedadDTO[]> {
  return sq<NovedadDTO>(`${SELECT} WHERE n.paciente_id = $1 ORDER BY n.fecha_novedad DESC, n.id DESC`, [afiliadoId]);
}

function buildWhere(f: Omit<NovedadListParams, 'page' | 'pageSize'>) {
  const c: string[] = []; const p: unknown[] = [];
  if (f.tipo) { p.push(f.tipo); c.push(`tn.codigo = $${p.length}`); }
  if (f.estado) { p.push(f.estado); c.push(`en.codigo = $${p.length}`); }
  if (f.desde) { p.push(f.desde); c.push(`n.fecha_novedad >= $${p.length}::date`); }
  if (f.hasta) { p.push(f.hasta); c.push(`n.fecha_novedad <= $${p.length}::date`); }
  return { where: c.length ? `WHERE ${c.join(' AND ')}` : '', params: p };
}

export async function listNovedadesPaged(f: NovedadListParams): Promise<PagedResult<NovedadDTO>> {
  const { where, params } = buildWhere(f);
  const rows = await sq<NovedadDTO & { _total: number }>(
    `SELECT x.*, count(*) OVER ()::int AS "_total" FROM (${SELECT} ${where}) x
      ORDER BY x."fechaNovedad" DESC, x.id DESC
      LIMIT ${f.pageSize} OFFSET ${(f.page - 1) * f.pageSize}`, params);
  const total = rows[0]?._total ?? 0;
  return { items: rows.map(({ _total, ...r }) => r), total, page: f.page, pageSize: f.pageSize,
           totalPages: Math.max(Math.ceil(total / f.pageSize), 1) };
}

export function listNovedadesExport(f: Omit<NovedadListParams, 'page' | 'pageSize'>) {
  const { where, params } = buildWhere(f);
  return sq(
    `SELECT x."fechaNovedad" AS "FECHA_NOVEDAD", x."fechaReporte" AS "FECHA_REPORTE",
            x."tipoDocumento" AS "TIPO_DOC", x."numeroDocumento" AS "DOCUMENTO", x."nombreCompleto" AS "NOMBRE",
            x.convenio AS "CONVENIO", x.tipo AS "TIPO_NOVEDAD", x.estado AS "ESTADO", x.descripcion AS "DESCRIPCION",
            x.soporte AS "SOPORTE", x."motivoAnulacion" AS "MOTIVO_ANULACION",
            x."creadoPor" AS "REGISTRO", x."creadoEn" AS "FECHA_REGISTRO"
       FROM (${SELECT} ${where}) x ORDER BY x."fechaNovedad" DESC, x.id DESC`, params);
}

/** Registra la novedad. Si el tipo tiene estado_resultante, la BD actualiza el estado del afiliado. */
export async function createNovedad(usuario: string, afiliadoId: number, d: NovedadInput): Promise<number> {
  const metadata = d.soporte ? { soporte: d.soporte } : {};
  return stx(usuario, async (c) => {
    const r = await c.query<{ id: number }>(
      `INSERT INTO clinica.novedad (paciente_id, tipo_novedad_id, fecha_novedad, fecha_reporte, descripcion, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING id`,
      [afiliadoId, d.tipoNovedadId, d.fechaNovedad, d.fechaReporte, d.descripcion, JSON.stringify(metadata)]);
    return primera(r.rows, 'novedad creada').id;
  });
}

/** Anula (nunca borra). Si la novedad cambió el estado, la BD lo revierte. */
export async function anularNovedad(usuario: string, id: number, motivo: string): Promise<boolean> {
  const r = await stx(usuario, (c) => c.query(
    `UPDATE clinica.novedad
        SET estado_novedad_id = clinica.id_param('ESTADO_NOVEDAD', 'ANULADA'),
            metadata = metadata || jsonb_build_object('motivo_anulacion', $2::text, 'anulada_por', $3::text)
      WHERE id = $1 AND estado_novedad_id <> clinica.id_param('ESTADO_NOVEDAD', 'ANULADA')`,
    [id, motivo, usuario]));
  return (r.rowCount ?? 0) > 0;
}
