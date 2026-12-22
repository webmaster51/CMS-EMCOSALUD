import { useEffect, useRef, useState } from 'react';
import type { AfiliadoListItemDTO, CatalogosDTO, PagedResult } from '@/lib/dto/afiliado';
import type { AfiliadoListParams } from '@/lib/validations/afiliado';
import ImportarDialog from './ImportarDialog';
import { Alerta, Badge, Exportar, Paginacion, RUTAS, apiFetch, cls, toQuery, useDebounced } from './ui';

interface Props {
  initial: PagedResult<AfiliadoListItemDTO>;
  initialParams: AfiliadoListParams;
  catalogos: CatalogosDTO;
  puedeImportar?: boolean | undefined;
}

export default function AfiliadosTable({ initial, initialParams, catalogos, puedeImportar = false }: Props) {
  const [data, setData] = useState(initial);
  const [f, setF] = useState(initialParams);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [importar, setImportar] = useState(false);
  const q = useDebounced(f.q);
  const primera = useRef(true);

  const filtros = { q, convenio: f.convenio, estado: f.estado, sitio: f.sitio, derechos: f.derechos };
  const clave = toQuery({ ...filtros, page: f.page, pageSize: f.pageSize });

  async function cargar() {
    setCargando(true); setError('');
    try {
      setData(await apiFetch<PagedResult<AfiliadoListItemDTO>>(`${RUTAS.api}?${clave}`));
      window.history.replaceState(null, '', `${window.location.pathname}?${clave}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    if (primera.current) { primera.current = false; return; }   // la primera página viene del servidor
    void cargar();
  }, [clave]);

  const set = (k: keyof AfiliadoListParams, v: string) => setF((p) => ({ ...p, [k]: v, page: 1 }));
  const hayFiltros = !!(f.q || f.convenio || f.estado || f.sitio || f.derechos);

  return (
    <div className="space-y-4">
      {error && <Alerta tono="error" onClose={() => setError('')}>{error}</Alerta>}

      <div className={`${cls.card} grid gap-3 sm:grid-cols-2 lg:grid-cols-6`}>
        <div className="lg:col-span-2">
          <label className={cls.label} htmlFor="af-q">Documento o nombre</label>
          <input id="af-q" className={cls.input} placeholder="Ej: 41468086 o MUÑOZ MESA" value={f.q}
            onChange={(e) => set('q', e.target.value)} autoFocus />
        </div>
        <Filtro label="Convenio" value={f.convenio} onChange={(v) => set('convenio', v)}
          opciones={catalogos['CONVENIO']?.map((o) => [o.codigo, o.nombre])} />
        <Filtro label="Estado" value={f.estado} onChange={(v) => set('estado', v)}
          opciones={catalogos['ESTADO_AFILIACION']?.map((o) => [o.codigo, o.nombre])} />
        <Filtro label="Sitio de atención" value={f.sitio} onChange={(v) => set('sitio', v)}
          opciones={catalogos['SITIO_ATENCION']?.map((o) => [o.nombre, o.nombre])} />
        <Filtro label="Derechos" value={f.derechos} onChange={(v) => set('derechos', v)}
          opciones={[['si', 'Con derechos'], ['no', 'Sin derechos']]} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hayFiltros && (
          <button type="button" className={cls.btnLink}
            onClick={() => setF({ ...initialParams, q: '', convenio: '', estado: '', sitio: '', derechos: '', page: 1 })}>
            Limpiar filtros
          </button>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Exportar base={`${RUTAS.api}/exportar?recurso=afiliados&${toQuery(filtros)}`} />
          {puedeImportar && <button type="button" className={cls.btnSec} onClick={() => setImportar(true)}>Carga masiva</button>}
          <a className={cls.btn} href={`${RUTAS.afiliados}/nuevo`}>+ Nuevo afiliado</a>
        </div>
      </div>

      <div className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm ${cargando ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className={cls.th}>Documento</th><th className={cls.th}>Nombre</th><th className={cls.th}>Edad</th>
                <th className={cls.th}>Convenio</th><th className={cls.th}>Tipo / parentesco</th><th className={cls.th}>Sitio</th>
                <th className={cls.th}>Expira</th><th className={cls.th}>Estado</th><th className={cls.th}>Derechos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-sky-50/50" onClick={() => { window.location.href = `${RUTAS.afiliados}/${a.id}`; }}>
                  <td className={`${cls.td} whitespace-nowrap font-medium text-sky-700`}>
                    <a href={`${RUTAS.afiliados}/${a.id}`} onClick={(e) => e.stopPropagation()}>{a.tipoDocumento} {a.numeroDocumento}</a>
                  </td>
                  <td className={cls.td}>{a.nombreCompleto}</td>
                  <td className={cls.td}>{a.edad ?? '—'}</td>
                  <td className={cls.td}>{a.convenio}</td>
                  <td className={cls.td}>{a.tipoAfiliado}<div className="text-xs text-slate-400">{a.parentesco}</div></td>
                  <td className={cls.td}>{a.sitioAtencion}</td>
                  <td className={`${cls.td} whitespace-nowrap`}>{a.fechaExpiracion ?? '—'}</td>
                  <td className={cls.td}>{a.estadoAfiliacion}</td>
                  <td className={cls.td} title={a.mensaje}>
                    <Badge tono={a.tieneDerechos ? 'ok' : 'error'}>{a.tieneDerechos ? 'Sí' : 'No'}</Badge>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-10 text-center text-sm text-slate-500">
                  {hayFiltros ? 'Sin resultados para estos filtros.' : 'Aún no hay afiliados. Usa “Carga masiva” para subir la base.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <Paginacion page={data.page} totalPages={data.totalPages} total={data.total} cargando={cargando}
          onChange={(p) => setF((x) => ({ ...x, page: p }))} />
      </div>

      <ImportarDialog abierto={importar} onClose={() => setImportar(false)} onImportado={() => void cargar()} />
    </div>
  );
}

function Filtro({ label, value, onChange, opciones = [] }:
  { label: string; value: string; onChange: (v: string) => void; opciones?: [string, string][] | undefined }) {
  return (
    <div>
      <label className={cls.label}>{label}</label>
      <select className={cls.input} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Todos</option>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
}
