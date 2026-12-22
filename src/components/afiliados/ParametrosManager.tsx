// Administración de catálogos (tipo_parametro / parametro) de la base de afiliados
import { useEffect, useState, type FormEvent } from 'react';
import type { OpcionDTO, ParametroDTO, TipoParametroDTO } from '@/lib/dto/afiliado';
import { Alerta, ApiError, Badge, Campo, Exportar, RUTAS, apiFetch, cls } from './ui';

interface Detalle { tipo: TipoParametroDTO; valores: ParametroDTO[]; padres: OpcionDTO[] }
interface Props { tiposIniciales: TipoParametroDTO[]; tipoInicial?: string | undefined }

type FormValor = {
  id?: number; codigo: string; nombre: string; descripcion: string; padreId: string; orden: string;
  activo: boolean; vigenteDesde: string; vigenteHasta: string; metadata: string;
};
const valorVacio = (): FormValor => ({ codigo: '', nombre: '', descripcion: '', padreId: '', orden: '0', activo: true,
  vigenteDesde: '', vigenteHasta: '', metadata: '{}' });

export default function ParametrosManager({ tiposIniciales, tipoInicial }: Props) {
  const [tipos, setTipos] = useState(tiposIniciales);
  const [actual, setActual] = useState(tipoInicial ?? tiposIniciales[0]?.codigo ?? '');
  const [det, setDet] = useState<Detalle | null>(null);
  const [form, setForm] = useState<FormValor | null>(null);
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null);
  const [nuevoTipo, setNuevoTipo] = useState<{ codigo: string; nombre: string; descripcion: string; tipoPadreId: string } | null>(null);
  const [filtro, setFiltro] = useState('');

  useEffect(() => {
    if (!actual) return;
    setDet(null); setForm(null);
    apiFetch<Detalle>(`${RUTAS.apiParametros}/${actual}`)
      .then(setDet).catch((e) => setMsg({ tono: 'error', texto: (e as Error).message }));
    window.history.replaceState(null, '', `${window.location.pathname}?tipo=${actual}`);
  }, [actual]);

  function editar(v?: ParametroDTO) {
    setErrores({});
    setForm(v ? {
      id: v.id, codigo: v.codigo, nombre: v.nombre, descripcion: v.descripcion ?? '', padreId: v.padreId ? String(v.padreId) : '',
      orden: String(v.orden), activo: v.activo, vigenteDesde: v.vigenteDesde ?? '', vigenteHasta: v.vigenteHasta ?? '',
      metadata: JSON.stringify(v.metadata, null, 2),
    } : valorVacio());
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form || !det) return;
    let metadata: unknown;
    try { metadata = JSON.parse(form.metadata || '{}'); } catch { setErrores({ metadata: ['JSON inválido'] }); return; }
    try {
      const r = await apiFetch<Detalle>(`${RUTAS.apiParametros}/${det.tipo.codigo}`, {
        method: 'POST',
        body: JSON.stringify({ ...form, metadata, orden: Number(form.orden) || 0 }),
      });
      setDet(r); setForm(null); setMsg({ tono: 'ok', texto: 'Guardado' });
      setTipos((ts) => ts.map((t) => (t.codigo === r.tipo.codigo ? { ...t, total: r.valores.length } : t)));
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrores(err.fieldErrors);
      setMsg({ tono: 'error', texto: (err as Error).message });
    }
  }

  async function crearTipo(e: FormEvent) {
    e.preventDefault();
    if (!nuevoTipo) return;
    try {
      const r = await apiFetch<TipoParametroDTO[]>(RUTAS.apiParametros, { method: 'POST', body: JSON.stringify(nuevoTipo) });
      setTipos(r); setNuevoTipo(null); setMsg({ tono: 'ok', texto: 'Catálogo creado' });
      const codigo = r.find((t) => t.nombre === nuevoTipo.nombre.trim())?.codigo;
      if (codigo) setActual(codigo);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrores(err.fieldErrors);
      setMsg({ tono: 'error', texto: (err as Error).message });
    }
  }

  const ayuda = det?.tipo.metadata?.['claves_metadata'] as Record<string, string> | undefined;
  const valores = (det?.valores ?? []).filter((v) => !filtro || `${v.codigo} ${v.nombre}`.toLowerCase().includes(filtro.toLowerCase()));
  const set = (k: keyof FormValor, v: string | boolean) => setForm((p) => (p ? { ...p, [k]: v } : p));

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <aside className={`${cls.card} h-fit p-2`}>
        <ul className="space-y-0.5">
          {tipos.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => setActual(t.codigo)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm ${t.codigo === actual ? 'bg-sky-50 font-medium text-sky-800' : 'text-slate-700 hover:bg-slate-50'}`}>
                <span>{t.nombre}</span><span className="text-xs text-slate-400">{t.total}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-slate-100 p-2">
          {nuevoTipo ? (
            <form onSubmit={crearTipo} className="space-y-2">
              <Campo label="Código" error={errores['codigo']} requerido><input className={cls.input} value={nuevoTipo.codigo} placeholder="EPS_ORIGEN" onChange={(e) => setNuevoTipo({ ...nuevoTipo, codigo: e.target.value })} /></Campo>
              <Campo label="Nombre" error={errores['nombre']} requerido><input className={cls.input} value={nuevoTipo.nombre} onChange={(e) => setNuevoTipo({ ...nuevoTipo, nombre: e.target.value })} /></Campo>
              <Campo label="Catálogo padre (opcional)">
                <select className={cls.input} value={nuevoTipo.tipoPadreId} onChange={(e) => setNuevoTipo({ ...nuevoTipo, tipoPadreId: e.target.value })}>
                  <option value="">Ninguno</option>{tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </Campo>
              <div className="flex gap-2"><button className={cls.btn}>Crear</button><button type="button" className={cls.btnSec} onClick={() => setNuevoTipo(null)}>✕</button></div>
            </form>
          ) : (
            <button type="button" className={cls.btnLink} onClick={() => { setErrores({}); setNuevoTipo({ codigo: '', nombre: '', descripcion: '', tipoPadreId: '' }); }}>+ Nuevo catálogo</button>
          )}
        </div>
      </aside>

      <div className="space-y-4">
        {msg && <Alerta tono={msg.tono} onClose={() => setMsg(null)}>{msg.texto}</Alerta>}
        {!det && <p className="text-sm text-slate-500">Cargando…</p>}
        {det && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-800">{det.tipo.nombre} <code className="ml-1 text-xs text-slate-400">{det.tipo.codigo}</code></h2>
                {det.tipo.descripcion && <p className="text-xs text-slate-500">{det.tipo.descripcion}</p>}
              </div>
              <div className="ml-auto flex items-center gap-2">
                <input className={`${cls.input} w-48`} placeholder="Filtrar…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
                <Exportar base={`${RUTAS.api}/exportar?recurso=parametros&tipo=${det.tipo.codigo}`} />
                <button type="button" className={cls.btn} onClick={() => editar()}>+ Nuevo valor</button>
              </div>
            </div>

            {form && (
              <form onSubmit={guardar} className={`${cls.card} grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
                <h3 className="text-sm font-semibold text-slate-800 sm:col-span-2 lg:col-span-4">{form.id ? `Editar ${form.codigo}` : 'Nuevo valor'}</h3>
                <Campo label="Código" error={errores['codigo']} requerido><input className={cls.input} value={form.codigo} onChange={(e) => set('codigo', e.target.value)} /></Campo>
                <Campo label="Nombre" error={errores['nombre']} requerido className="lg:col-span-2"><input className={cls.input} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} /></Campo>
                <Campo label="Orden" error={errores['orden']}><input type="number" className={cls.input} value={form.orden} onChange={(e) => set('orden', e.target.value)} /></Campo>
                {det.padres.length > 0 && (
                  <Campo label={`Pertenece a (${det.tipo.tipoPadreCodigo})`} error={errores['padreId']}>
                    <select className={cls.input} value={form.padreId} onChange={(e) => set('padreId', e.target.value)}>
                      <option value="">—</option>{det.padres.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                  </Campo>
                )}
                <Campo label="Vigente desde" error={errores['vigenteDesde']}><input type="date" className={cls.input} value={form.vigenteDesde} onChange={(e) => set('vigenteDesde', e.target.value)} /></Campo>
                <Campo label="Vigente hasta" error={errores['vigenteHasta']}><input type="date" className={cls.input} value={form.vigenteHasta} onChange={(e) => set('vigenteHasta', e.target.value)} /></Campo>
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                  <input type="checkbox" checked={form.activo} onChange={(e) => set('activo', e.target.checked)} /> Activo
                </label>
                <Campo label="Descripción" className="sm:col-span-2 lg:col-span-4"><input className={cls.input} value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} /></Campo>
                <Campo label="Metadata (JSON)" error={errores['metadata']} className="sm:col-span-2 lg:col-span-4">
                  <textarea className={`${cls.input} font-mono text-xs`} rows={4} value={form.metadata} onChange={(e) => set('metadata', e.target.value)} />
                </Campo>
                {ayuda && (
                  <p className="text-xs text-slate-500 sm:col-span-2 lg:col-span-4">
                    Claves que usa el sistema: {Object.entries(ayuda).map(([k, v]) => <span key={k} className="mr-3"><code>{k}</code> ({v})</span>)}
                  </p>
                )}
                <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
                  <button className={cls.btn}>Guardar</button>
                  <button type="button" className={cls.btnSec} onClick={() => setForm(null)}>Cancelar</button>
                </div>
              </form>
            )}

            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50"><tr>
                    <th className={cls.th}>Orden</th><th className={cls.th}>Código</th><th className={cls.th}>Nombre</th>
                    {det.padres.length > 0 && <th className={cls.th}>Pertenece a</th>}
                    <th className={cls.th}>Metadata</th><th className={cls.th}>Activo</th><th className={cls.th}></th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {valores.map((v) => (
                      <tr key={v.id} className={v.activo ? '' : 'opacity-50'}>
                        <td className={cls.td}>{v.orden}</td>
                        <td className={cls.td}><code className="text-xs">{v.codigo}</code></td>
                        <td className={cls.td}>{v.nombre}</td>
                        {det.padres.length > 0 && <td className={cls.td}>{v.padreNombre}</td>}
                        <td className={cls.td}>
                          {Object.keys(v.metadata).length > 0 && <code className="block max-w-xs truncate text-xs text-slate-500" title={JSON.stringify(v.metadata)}>{JSON.stringify(v.metadata)}</code>}
                          {v.metadata['auto_creado'] === true && <Badge tono="aviso">Creado por importación</Badge>}
                        </td>
                        <td className={cls.td}>{v.activo ? 'Sí' : 'No'}</td>
                        <td className={cls.td}><button type="button" className={cls.btnLink} onClick={() => editar(v)}>Editar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
