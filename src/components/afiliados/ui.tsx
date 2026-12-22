// Piezas compartidas de los componentes de afiliados (Tailwind)
import { useEffect, useState, type ReactNode } from 'react';
import type { ApiErrorDTO } from '@/lib/dto/afiliado';

/** Rutas del módulo. Cámbialas si tus páginas de admin viven en otra ruta. */
export const RUTAS = {
  afiliados: '/admin/afiliados',
  novedades: '/admin/afiliados/novedades',
  parametros: '/admin/parametros-salud',
  api: '/api/afiliados',
  apiParametros: '/api/parametros-salud',
};

export const cls = {
  input: 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50 disabled:text-slate-500',
  label: 'mb-1 block text-xs font-medium text-slate-600',
  btn: 'inline-flex items-center justify-center gap-1.5 rounded-md bg-sky-700 px-3 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50',
  btnSec: 'inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50',
  btnDanger: 'inline-flex items-center justify-center gap-1.5 rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50',
  btnLink: 'text-sm font-medium text-sky-700 hover:underline',
  card: 'rounded-lg border border-slate-200 bg-white p-4 shadow-sm',
  th: 'whitespace-nowrap px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500',
  td: 'px-3 py-2 align-top text-sm text-slate-700',
};

export class ApiError extends Error {
  constructor(message: string, public fieldErrors?: Record<string, string[]>) { super(message); }
}

/** fetch a la API del módulo con manejo de errores uniforme. */
export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const esJson = init.body && !(init.body instanceof FormData);
  const r = await fetch(url, {
    ...init,
    headers: { Accept: 'application/json', ...(esJson ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
  });
  const tipo = r.headers.get('content-type') ?? '';
  if (!tipo.includes('application/json')) {
    throw new ApiError(r.status === 401 || r.status === 403 || r.redirected
      ? 'Tu sesión expiró o no tienes permiso. Recarga la página.'
      : `Error ${r.status} del servidor`);
  }
  const data = await r.json();
  if (!r.ok) {
    const e = data as ApiErrorDTO;
    throw new ApiError(e.error ?? `Error ${r.status}`, e.fieldErrors);
  }
  return data as T;
}

export const toQuery = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)])).toString();

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function Badge({ tono, children }: { tono: 'ok' | 'error' | 'gris' | 'aviso'; children: ReactNode }) {
  const t = {
    ok: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    error: 'bg-red-50 text-red-700 ring-red-200',
    gris: 'bg-slate-100 text-slate-600 ring-slate-200',
    aviso: 'bg-amber-50 text-amber-700 ring-amber-200',
  }[tono];
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${t}`}>{children}</span>;
}

export function Alerta({ tono, children, onClose }: { tono: 'ok' | 'error'; children: ReactNode; onClose?: (() => void) | undefined }) {
  const t = tono === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800';
  return (
    <div className={`mb-4 flex items-start gap-3 rounded-md border px-4 py-3 text-sm ${t}`} role={tono === 'error' ? 'alert' : 'status'}>
      <div className="flex-1">{children}</div>
      {onClose && <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Cerrar">✕</button>}
    </div>
  );
}

export function Campo({ label, error, children, className = '', requerido = false }:
  { label: string; error?: string[] | string | undefined; children: ReactNode; className?: string | undefined; requerido?: boolean | undefined }) {
  const msg = Array.isArray(error) ? error[0] : error;
  return (
    <label className={`block ${className}`}>
      <span className={cls.label}>{label}{requerido && <span className="text-red-600"> *</span>}</span>
      {children}
      {msg && <span className="mt-1 block text-xs text-red-600">{msg}</span>}
    </label>
  );
}

export function Paginacion({ page, totalPages, total, onChange, cargando }:
  { page: number; totalPages: number; total: number; onChange: (p: number) => void; cargando?: boolean | undefined }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-3 py-2 text-sm text-slate-600">
      <span>{total.toLocaleString('es-CO')} registro(s)</span>
      <div className="flex items-center gap-2">
        <button type="button" className={cls.btnSec} disabled={page <= 1 || cargando} onClick={() => onChange(page - 1)}>Anterior</button>
        <span>Página {page} de {totalPages}</span>
        <button type="button" className={cls.btnSec} disabled={page >= totalPages || cargando} onClick={() => onChange(page + 1)}>Siguiente</button>
      </div>
    </div>
  );
}

/** Botones de exportación (descarga directa). */
export function Exportar({ base }: { base: string }) {
  const sep = base.includes('?') ? '&' : '?';
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-slate-300 shadow-sm">
      <span className="bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">Exportar</span>
      {(['xlsx', 'csv', 'json'] as const).map((f) => (
        <a key={f} href={`${base}${sep}formato=${f}`} className="border-l border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
          {f === 'xlsx' ? 'Excel' : f.toUpperCase()}
        </a>
      ))}
    </div>
  );
}

export const hoyBogota = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
