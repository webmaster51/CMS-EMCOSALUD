import { useEffect, useRef, useState } from 'react';
import type { CatalogosDTO, NovedadDTO, PagedResult } from '@/lib/dto/afiliado';
import type { NovedadListParams } from '@/lib/validations/afiliado';
import { Alerta, Badge, Exportar, Paginacion, RUTAS, apiFetch, cls, toQuery } from './ui';

interface Props { initial: PagedResult<NovedadDTO>; initialParams: NovedadListParams; catalogos: CatalogosDTO }

export default function NovedadesTable({ initial, initialParams, catalogos }: Props) {
  const [data, setData] = useState(initial);
  const [f, setF] = useState(initialParams);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const primera = useRef(true);
  const filtros = { tipo: f.tipo, estado: f.estado, desde: f.desde, hasta: f.hasta };
  const clave = toQuery({ ...filtros, page: f.page, pageSize: f.pageSize });

  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    setCargando(true); setError('');
    apiFetch<PagedResult<NovedadDTO>>(`${RUTAS.api}/novedades?${clave}`)
      .then((r) => { setData(r); window.history.replaceState(null, '', `${window.location.pathname}?${clave}`); })
      .catch((e) => setError((e as Error).message))
      .finally(() => setCargando(false));
  }, [clave]);

  const set = (k: keyof NovedadListParams, v: string) => setF((p) => ({ ...p, [k]: v, page: 1 }));

  return (
    <div className="space-y-4">
      {error && <Alerta tono="error" onClose={() => setError('')}>{error}</Alerta>}
      <div className={`${cls.card} grid gap-3 sm:grid-cols-2 lg:grid-cols-5`}>
        <div>
          <label className={cls.label}>Tipo</label>
          <select className={cls.input} value={f.tipo} onChange={(e) => set('tipo', e.target.value)}>
            <option value="">Todos</option>
            {(catalogos['TIPO_NOVEDAD'] ?? []).map((o) => <option key={o.id} value={o.codigo}>{o.nombre}</option>)}
          </select>
        </div>
        <div>
          <label className={cls.label}>Estado</label>
          <select className={cls.input} value={f.estado} onChange={(e) => set('estado', e.target.value)}>
            <option value="">Todos</option>
            {(catalogos['ESTADO_NOVEDAD'] ?? []).map((o) => <option key={o.id} value={o.codigo}>{o.nombre}</option>)}
          </select>
        </div>
        <div><label className={cls.label}>Desde</label><input type="date" className={cls.input} value={f.desde} onChange={(e) => set('desde', e.target.value)} /></div>
        <div><label className={cls.label}>Hasta</label><input type="date" className={cls.input} value={f.hasta} onChange={(e) => set('hasta', e.target.value)} /></div>
        <div className="flex items-end"><Exportar base={`${RUTAS.api}/exportar?recurso=novedades&${toQuery(filtros)}`} /></div>
      </div>

      <div className={`overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm ${cargando ? 'opacity-60' : ''}`}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr>
              <th className={cls.th}>Fecha</th><th className={cls.th}>Afiliado</th><th className={cls.th}>Convenio</th>
              <th className={cls.th}>Tipo</th><th className={cls.th}>Descripción</th><th className={cls.th}>Estado</th><th className={cls.th}>Registró</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((n) => (
                <tr key={n.id} className={n.estado === 'ANULADA' ? 'opacity-50' : ''}>
                  <td className={`${cls.td} whitespace-nowrap`}>{n.fechaNovedad}</td>
                  <td className={cls.td}>
                    <a className="font-medium text-sky-700 hover:underline" href={`${RUTAS.afiliados}/${n.afiliadoId}`}>{n.tipoDocumento} {n.numeroDocumento}</a>
                    <div className="text-xs text-slate-500">{n.nombreCompleto}</div>
                  </td>
                  <td className={cls.td}>{n.convenio}</td>
                  <td className={cls.td}>{n.tipo}</td>
                  <td className={cls.td}>{n.descripcion}{n.motivoAnulacion && <div className="text-xs text-red-600">Anulada: {n.motivoAnulacion}</div>}</td>
                  <td className={cls.td}><Badge tono={n.estado === 'ANULADA' ? 'error' : 'gris'}>{n.estado}</Badge></td>
                  <td className={`${cls.td} text-xs text-slate-500`}>{n.creadoPor}<div>{n.creadoEn}</div></td>
                </tr>
              ))}
              {data.items.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-slate-500">Sin novedades.</td></tr>}
            </tbody>
          </table>
        </div>
        <Paginacion page={data.page} totalPages={data.totalPages} total={data.total} cargando={cargando}
          onChange={(p) => setF((x) => ({ ...x, page: p }))} />
      </div>
    </div>
  );
}
