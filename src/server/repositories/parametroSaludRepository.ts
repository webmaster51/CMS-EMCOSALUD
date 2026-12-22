import { sq, stx, ErrorNegocio, primera } from '@/server/db/saludDb';
import type { ParametroInput, TipoParametroInput } from '@/lib/validations/afiliado';
import type { CatalogosDTO, OpcionDTO, ParametroDTO, TipoParametroDTO } from '@/lib/dto/afiliado';

/** Opciones activas de varios catálogos en una consulta. */
export async function getCatalogos(tipos: readonly string[]): Promise<CatalogosDTO> {
  const rows = await sq<OpcionDTO & { tipo: string }>(
    `SELECT t.codigo AS tipo, p.id, p.codigo, p.nombre, p.padre_id AS "padreId"
       FROM clinica.parametro p JOIN clinica.tipo_parametro t ON t.id = p.tipo_parametro_id
      WHERE t.codigo = ANY($1) AND p.activo
      ORDER BY t.codigo, p.orden, p.nombre`, [tipos]);
  const r: CatalogosDTO = Object.fromEntries(tipos.map((t) => [t, []]));
  for (const { tipo, ...o } of rows) (r[tipo] ??= []).push(o);
  return r;
}

const TIPO_COLS = `t.id, t.codigo, t.nombre, t.descripcion, tp.codigo AS "tipoPadreCodigo",
  t.es_sistema AS "esSistema", t.metadata,
  (SELECT count(*)::int FROM clinica.parametro p WHERE p.tipo_parametro_id = t.id) AS total`;

export function listTipos(): Promise<TipoParametroDTO[]> {
  return sq<TipoParametroDTO>(
    `SELECT ${TIPO_COLS} FROM clinica.tipo_parametro t
       LEFT JOIN clinica.tipo_parametro tp ON tp.id = t.tipo_padre_id ORDER BY t.nombre`);
}

export async function getTipo(codigo: string): Promise<TipoParametroDTO | null> {
  const [t] = await sq<TipoParametroDTO>(
    `SELECT ${TIPO_COLS} FROM clinica.tipo_parametro t
       LEFT JOIN clinica.tipo_parametro tp ON tp.id = t.tipo_padre_id WHERE t.codigo = $1`, [codigo.toUpperCase()]);
  return t ?? null;
}

export function listParametros(tipoId: number): Promise<ParametroDTO[]> {
  return sq<ParametroDTO>(
    `SELECT p.id, p.tipo_parametro_id AS "tipoParametroId", p.codigo, p.nombre, p.descripcion,
            p.padre_id AS "padreId", pp.nombre AS "padreNombre", p.orden, p.activo,
            p.vigente_desde AS "vigenteDesde", p.vigente_hasta AS "vigenteHasta", p.metadata
       FROM clinica.parametro p LEFT JOIN clinica.parametro pp ON pp.id = p.padre_id
      WHERE p.tipo_parametro_id = $1 ORDER BY p.orden, p.nombre`, [tipoId]);
}

export async function createTipo(usuario: string, d: TipoParametroInput): Promise<number> {
  return stx(usuario, async (c) => {
    const r = await c.query<{ id: number }>(
      `INSERT INTO clinica.tipo_parametro (codigo, nombre, descripcion, tipo_padre_id)
       VALUES ($1, $2, $3, $4) RETURNING id`, [d.codigo, d.nombre, d.descripcion, d.tipoPadreId]);
    return primera(r.rows, 'catálogo creado').id;
  });
}

export async function saveParametro(usuario: string, tipoId: number, d: ParametroInput): Promise<number> {
  const v = [tipoId, d.codigo, d.nombre, d.descripcion, d.padreId, d.orden, d.activo,
             d.vigenteDesde, d.vigenteHasta, JSON.stringify(d.metadata)];
  return stx(usuario, async (c) => {
    if (d.id) {
      const r = await c.query<{ id: number }>(
        `UPDATE clinica.parametro SET codigo = $2, nombre = $3, descripcion = $4, padre_id = $5, orden = $6,
                activo = $7, vigente_desde = $8, vigente_hasta = $9, metadata = $10::jsonb
          WHERE id = $11 AND tipo_parametro_id = $1 RETURNING id`, [...v, d.id]);
      const fila = r.rows[0];
      if (!fila) throw new ErrorNegocio('El parámetro no existe en este catálogo.');
      return fila.id;
    }
    const r = await c.query<{ id: number }>(
      `INSERT INTO clinica.parametro (tipo_parametro_id, codigo, nombre, descripcion, padre_id, orden,
                                      activo, vigente_desde, vigente_hasta, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb) RETURNING id`, v);
    return primera(r.rows, 'parámetro creado').id;
  });
}

export function listParametrosExport(tipo: string) {
  return sq(
    `SELECT tipo AS "TIPO", codigo AS "CODIGO", nombre AS "NOMBRE", descripcion AS "DESCRIPCION",
            padre_codigo AS "PADRE", orden AS "ORDEN", CASE WHEN activo THEN 'SI' ELSE 'NO' END AS "ACTIVO",
            vigente_desde AS "VIGENTE_DESDE", vigente_hasta AS "VIGENTE_HASTA", metadata AS "METADATA"
       FROM clinica.v_parametro WHERE ($1 = '' OR tipo = $1) ORDER BY tipo, orden, nombre`, [tipo.toUpperCase()]);
}
