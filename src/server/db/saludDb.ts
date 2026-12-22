// Conexión a la base de afiliados (contenedor salud-db). Independiente de la BD del CMS.
// .env:  SALUD_DB_URL=postgres://cms_app:CLAVE@localhost:5433/salud   (local)
//        SALUD_DB_URL=postgres://cms_app:CLAVE@salud-db:5432/salud    (VPS)
import pg from 'pg';

// Declara la variable para TypeScript (local: import.meta.env · Docker: process.env)
declare global {
  interface ImportMetaEnv { readonly SALUD_DB_URL?: string }
  namespace NodeJS { interface ProcessEnv { SALUD_DB_URL?: string } }
}

// DATE como 'YYYY-MM-DD' (sin corrimiento de zona horaria).
// Solo para ESTE pool: no se cambia el comportamiento global de pg que usa el resto del CMS.
const tiposSalud = {
  getTypeParser: ((oid: number, formato?: 'text' | 'binary') =>
    oid === 1082 ? (v: string) => v : pg.types.getTypeParser(oid, formato as 'text')) as typeof pg.types.getTypeParser,
};

// En el VPS (Docker) llega por process.env. En local (npm run dev) Astro/Vite la expone
// en import.meta.env, que debe escribirse literal para que Vite la reemplace.
const SALUD_DB_URL: string | undefined = process.env.SALUD_DB_URL ?? import.meta.env.SALUD_DB_URL;

/** Lee otras variables (local y Docker). */
export const env = (k: string): string | undefined =>
  process.env[k] ?? (import.meta.env as Record<string, string | undefined>)[k];

const g = globalThis as unknown as { __saludPool?: pg.Pool };

export const saludPool: pg.Pool =
  g.__saludPool ??
  (g.__saludPool = new pg.Pool({
    connectionString: SALUD_DB_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    application_name: 'cms-afiliados',
    types: tiposSalud,
  }));

function verificarConfig() {
  if (!SALUD_DB_URL) {
    throw new Error('Falta SALUD_DB_URL en el .env (conexión a la base de afiliados). Reinicia npm run dev después de agregarla.');
  }
}

export async function sq<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  verificarConfig();
  const r = await saludPool.query(sql, params);
  return r.rows as T[];
}

/** Transacción con el usuario del CMS registrado en la auditoría (app.usuario). */
export async function stx<T>(usuario: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  verificarConfig();
  const c = await saludPool.connect();
  try {
    await c.query('BEGIN');
    await c.query("SELECT set_config('app.usuario', $1, true)", [usuario]);
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

/** Error de negocio: el mensaje se muestra tal cual al funcionario (HTTP 400). */
export class ErrorNegocio extends Error {}

/** Primera fila de un resultado; falla con un mensaje claro si no hay ninguna. */
export function primera<T>(rows: T[], queEs = 'registro'): T {
  const r = rows[0];
  if (r === undefined) throw new Error(`La base no devolvió el ${queEs} esperado.`);
  return r;
}

/** Errores de PostgreSQL -> mensaje para el funcionario. */
export function mensajeErrorDb(e: unknown): string {
  const err = e as { code?: string; message?: string; constraint?: string };
  switch (err.code) {
    case '23505':
      return err.constraint === 'uq_paciente_documento'
        ? 'Ya existe un afiliado con ese tipo y número de documento.'
        : 'Ya existe un registro con ese código.';
    case '23503':
      return err.message?.includes('no es un parámetro')
        ? err.message.replace(/^.*?: /, '')
        : 'El registro está en uso o hace referencia a un dato que no existe.';
    case '23514':
      return 'Algún dato no cumple las reglas de la base (documento, fechas o formato).';
    case '22P02': case '22007': case '22008':
      return 'Formato inválido en algún campo (número o fecha).';
    case 'ECONNREFUSED': case 'ENOTFOUND':
      return 'No hay conexión con la base de afiliados (salud-db).';
    default:
      return err.message ?? 'Error inesperado.';
  }
}
