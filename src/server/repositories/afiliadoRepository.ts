import { sq, stx, primera } from '@/server/db/saludDb';
import type { AfiliadoListParams, AfiliadoInput } from '@/lib/validations/afiliado';
import type {
  PagedResult, AfiliadoListItemDTO, AfiliadoDetalleDTO, AfiliadoFormDTO, HistorialDTO, ResumenDTO,
} from '@/lib/dto/afiliado';

/** Columnas de la vista publico.v_estado_afiliacion -> DTO del listado */
const LIST_COLS = `
  v.paciente_id AS "id", v.tipo_documento AS "tipoDocumento", v.numero_documento AS "numeroDocumento",
  v.nombre_completo AS "nombreCompleto", v.edad, v.convenio, v.tipo_afiliado AS "tipoAfiliado",
  v.parentesco, v.sitio_atencion AS "sitioAtencion", v.fecha_expiracion AS "fechaExpiracion",
  v.estado_afiliacion AS "estadoAfiliacion", v.tiene_derechos AS "tieneDerechos", v.mensaje,
  v.ultima_novedad AS "ultimaNovedad", v.fecha_ultima_novedad AS "fechaUltimaNovedad"`;

type Filtro = Pick<AfiliadoListParams, 'q' | 'convenio' | 'estado' | 'sitio' | 'derechos'>;

function buildWhere(f: Filtro) {
  const c: string[] = []; const p: unknown[] = [];
  const q = f.q.trim();
  if (q) {
    const doc = q.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    if (/^\d{3,}$/.test(doc)) {
      // documento propio o documento del cotizante (trae a toda la familia)
      p.push(doc); c.push(`(v.numero_documento = $${p.length} OR v.documento_cotizante LIKE '% ' || $${p.length})`);
    } else {
      for (const palabra of q.toUpperCase().split(/\s+/).filter(Boolean).slice(0, 5)) {
        p.push(`%${palabra}%`); c.push(`v.nombre_completo LIKE $${p.length}`);
      }
    }
  }
  if (f.convenio) { p.push(f.convenio); c.push(`v.convenio_codigo = $${p.length}`); }
  if (f.estado) { p.push(f.estado); c.push(`v.estado_afiliacion = $${p.length}`); }
  if (f.sitio) { p.push(f.sitio); c.push(`v.sitio_atencion = $${p.length}`); }
  if (f.derechos === 'si') c.push('v.tiene_derechos');
  if (f.derechos === 'no') c.push('NOT v.tiene_derechos');
  return { where: c.length ? `WHERE ${c.join(' AND ')}` : '', params: p };
}

export async function listAfiliadosPaged(params: AfiliadoListParams): Promise<PagedResult<AfiliadoListItemDTO>> {
  const { where, params: p } = buildWhere(params);
  const { page, pageSize } = params;
  const rows = await sq<AfiliadoListItemDTO & { _total: number }>(
    `SELECT ${LIST_COLS}, count(*) OVER ()::int AS "_total"
       FROM publico.v_estado_afiliacion v ${where}
      ORDER BY v.nombre_completo, v.numero_documento
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`, p);
  const total = rows[0]?._total ?? 0;
  return {
    items: rows.map(({ _total, ...r }) => r),
    total, page, pageSize, totalPages: Math.max(Math.ceil(total / pageSize), 1),
  };
}

/** Filas completas para exportar a Excel/CSV/JSON (encabezados legibles). */
export function listAfiliadosExport(f: Filtro) {
  const { where, params } = buildWhere(f);
  return sq(
    `SELECT v.tipo_documento AS "TIPO_DOC", v.numero_documento AS "DOCUMENTO",
            p.primer_apellido AS "PRIMER_APELLIDO", p.segundo_apellido AS "SEGUNDO_APELLIDO",
            p.primer_nombre AS "PRIMER_NOMBRE", p.segundo_nombre AS "SEGUNDO_NOMBRE",
            v.fecha_nacimiento AS "FECHA_NACIMIENTO", v.edad AS "EDAD", v.sexo AS "SEXO",
            v.convenio AS "CONVENIO", v.tipo_afiliado AS "TIPO_AFILIADO", v.parentesco AS "PARENTESCO",
            v.documento_cotizante AS "DOC_COTIZANTE", v.plan AS "PLAN", v.categoria AS "CATEGORIA",
            v.departamento_atencion AS "DEPARTAMENTO", v.sitio_atencion AS "SITIO_ATENCION",
            v.fecha_afiliacion AS "FECHA_AFILIACION", v.fecha_expiracion AS "FECHA_EXPIRACION",
            v.estado_afiliacion AS "ESTADO", CASE WHEN v.tiene_derechos THEN 'SI' ELSE 'NO' END AS "TIENE_DERECHOS",
            v.mensaje AS "MENSAJE", v.ultima_novedad AS "ULTIMA_NOVEDAD", v.fecha_ultima_novedad AS "FECHA_ULTIMA_NOVEDAD",
            p.metadata #>> '{residencia,direccion}' AS "DIRECCION",
            (SELECT string_agg(t, ' | ') FROM jsonb_array_elements_text(p.metadata #> '{contacto,telefonos}') t) AS "TELEFONOS",
            p.metadata #>> '{contacto,email}' AS "EMAIL", p.metadata ->> 'carnet' AS "CARNET"
       FROM publico.v_estado_afiliacion v JOIN clinica.paciente p ON p.id = v.paciente_id
       ${where}
      ORDER BY v.nombre_completo`, params);
}

export async function getAfiliado(id: number): Promise<AfiliadoDetalleDTO | null> {
  const [r] = await sq<AfiliadoFormDTO & { id: number; creadoEn: string; creadoPor: string; actualizadoEn: string; actualizadoPor: string }>(
    `SELECT p.id, p.tipo_documento_id AS "tipoDocumentoId", p.numero_documento AS "numeroDocumento",
            p.primer_nombre AS "primerNombre", p.segundo_nombre AS "segundoNombre",
            p.primer_apellido AS "primerApellido", p.segundo_apellido AS "segundoApellido",
            p.fecha_nacimiento AS "fechaNacimiento", p.sexo_id AS "sexoId", p.convenio_id AS "convenioId",
            p.tipo_afiliado_id AS "tipoAfiliadoId", p.parentesco_id AS "parentescoId",
            p.cotizante_tipo_documento_id AS "cotizanteTipoDocumentoId",
            p.cotizante_numero_documento AS "cotizanteNumeroDocumento",
            p.categoria_id AS "categoriaId", p.plan_id AS "planId", p.sitio_atencion_id AS "sitioAtencionId",
            p.fecha_afiliacion AS "fechaAfiliacion", p.fecha_expiracion AS "fechaExpiracion",
            p.estado_afiliacion_id AS "estadoAfiliacionId",
            coalesce(ARRAY(SELECT jsonb_array_elements_text(p.metadata #> '{contacto,telefonos}')), '{}') AS "telefonos",
            p.metadata #>> '{contacto,email}' AS "email",
            p.metadata #>> '{residencia,direccion}' AS "direccion",
            p.metadata ->> 'carnet' AS "carnet",
            p.metadata,
            to_char(p.creado_en, 'YYYY-MM-DD HH24:MI') AS "creadoEn", p.creado_por AS "creadoPor",
            to_char(p.actualizado_en, 'YYYY-MM-DD HH24:MI') AS "actualizadoEn", p.actualizado_por AS "actualizadoPor"
       FROM clinica.paciente p WHERE p.id = $1`, [id]);
  if (!r) return null;
  const [estado] = await sq<AfiliadoListItemDTO>(
    `SELECT ${LIST_COLS} FROM publico.v_estado_afiliacion v WHERE v.paciente_id = $1`, [id]);
  if (!estado) return null;
  const { id: _id, creadoEn, creadoPor, actualizadoEn, actualizadoPor, ...form } = r;
  return { id, form, estado, creadoEn, creadoPor, actualizadoEn, actualizadoPor };
}

/** Campo del DTO -> columna de clinica.paciente */
const COLUMNAS: Record<string, string> = {
  tipoDocumentoId: 'tipo_documento_id', numeroDocumento: 'numero_documento',
  primerNombre: 'primer_nombre', segundoNombre: 'segundo_nombre',
  primerApellido: 'primer_apellido', segundoApellido: 'segundo_apellido',
  fechaNacimiento: 'fecha_nacimiento', sexoId: 'sexo_id', convenioId: 'convenio_id',
  tipoAfiliadoId: 'tipo_afiliado_id', parentescoId: 'parentesco_id',
  cotizanteTipoDocumentoId: 'cotizante_tipo_documento_id', cotizanteNumeroDocumento: 'cotizante_numero_documento',
  categoriaId: 'categoria_id', planId: 'plan_id', sitioAtencionId: 'sitio_atencion_id',
  fechaAfiliacion: 'fecha_afiliacion', fechaExpiracion: 'fecha_expiracion',
  estadoAfiliacionId: 'estado_afiliacion_id',
};

/** Metadata = metadata libre + campos de contacto del formulario. */
function construirMetadata(d: AfiliadoInput): Record<string, unknown> {
  const m: Record<string, any> = structuredClone(d.metadata ?? {});
  const contacto = { ...(m['contacto'] ?? {}), telefonos: d.telefonos };
  if (d.email) contacto.email = d.email; else delete contacto.email;
  m['contacto'] = contacto;
  const residencia = { ...(m['residencia'] ?? {}) };
  if (d.direccion) residencia.direccion = d.direccion; else delete residencia.direccion;
  m['residencia'] = residencia;
  if (d.carnet) m['carnet'] = d.carnet; else delete m['carnet'];
  return m;
}

export async function createAfiliado(usuario: string, d: AfiliadoInput): Promise<number> {
  const campos = Object.keys(COLUMNAS) as (keyof typeof COLUMNAS & keyof AfiliadoInput)[];
  const cols = [...campos.map((k) => COLUMNAS[k]), 'metadata'];
  const vals = [...campos.map((k) => d[k] ?? null), JSON.stringify(construirMetadata(d))];
  return stx(usuario, async (c) => {
    const r = await c.query<{ id: number }>(
      `INSERT INTO clinica.paciente (${cols.join(', ')})
       VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, vals);
    return primera(r.rows, 'afiliado creado').id;
  });
}

export async function updateAfiliado(usuario: string, id: number, d: AfiliadoInput): Promise<boolean> {
  const campos = Object.keys(COLUMNAS) as (keyof typeof COLUMNAS & keyof AfiliadoInput)[];
  const sets = [...campos.map((k, i) => `${COLUMNAS[k]} = $${i + 1}`), `metadata = $${campos.length + 1}::jsonb`];
  const vals = [...campos.map((k) => d[k] ?? null), JSON.stringify(construirMetadata(d)), id];
  const r = await stx(usuario, (c) => c.query(
    `UPDATE clinica.paciente SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals));
  return (r.rowCount ?? 0) > 0;
}

export function listHistorial(id: number): Promise<HistorialDTO[]> {
  return sq<HistorialDTO>(
    `SELECT to_char(a.fecha, 'YYYY-MM-DD HH24:MI') AS fecha, a.usuario, a.tabla, a.operacion, a.cambios
       FROM comun.auditoria a
      WHERE (a.tabla = 'paciente' AND a.registro_id = $1::text)
         OR (a.tabla = 'novedad' AND (coalesce(a.datos_despues, a.datos_antes) ->> 'paciente_id') = $1::text)
      ORDER BY a.fecha DESC, a.id DESC LIMIT 200`, [id]);
}

export function getResumen(): Promise<ResumenDTO[]> {
  return sq<ResumenDTO>(
    `SELECT convenio, estado_afiliacion AS "estadoAfiliacion",
            count(*) FILTER (WHERE tiene_derechos)::int AS "conDerechos",
            count(*) FILTER (WHERE NOT tiene_derechos)::int AS "sinDerechos"
       FROM publico.v_estado_afiliacion GROUP BY 1, 2 ORDER BY 1, 2`);
}
