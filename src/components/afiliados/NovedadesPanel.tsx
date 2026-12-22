import { useState, type FormEvent } from 'react';
import type { AfiliadoFormDTO, AfiliadoListItemDTO, NovedadDTO, OpcionDTO } from '@/lib/dto/afiliado';
import { Alerta, ApiError, Badge, Campo, RUTAS, apiFetch, cls, hoyBogota } from './ui';

interface Props {
  afiliadoId: number;
  initial: NovedadDTO[];
  tiposNovedad: OpcionDTO[];
  /** Se llama cuando una novedad cambia el estado del afiliado. */
  onCambio?: ((estado?: AfiliadoListItemDTO, form?: AfiliadoFormDTO) => void) | undefined;
}

const nueva = () => ({ tipoNovedadId: '', fechaNovedad: hoyBogota(), fechaReporte: '', descripcion: '', soporte: '' });

export default function NovedadesPanel({ afiliadoId, initial, tiposNovedad, onCambio }: Props) {
  const [lista, setLista] = useState(initial);
  const [form, setForm] = useState(nueva);
  const [abierto, setAbierto] = useState(false);
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [anulando, setAnulando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');

  async function registrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true); setErrores({}); setMsg(null);
    try {
      const r = await apiFetch<{ novedades: NovedadDTO[]; estado?: AfiliadoListItemDTO; form?: AfiliadoFormDTO }>(
        `${RUTAS.api}/${afiliadoId}/novedades`, { method: 'POST', body: JSON.stringify(form) });
      setLista(r.novedades); setForm(nueva()); setAbierto(false);
      setMsg({ tono: 'ok', texto: 'Novedad registrada' });
      onCambio?.(r.estado, r.form);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrores(err.fieldErrors);
      setMsg({ tono: 'error', texto: (err as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  async function anular(id: number) {
    setEnviando(true); setMsg(null);
    try {
      await apiFetch(`${RUTAS.api}/novedades/${id}/anular`, { method: 'POST', body: JSON.stringify({ motivo }) });
      const r = await apiFetch<NovedadDTO[]>(`${RUTAS.api}/${afiliadoId}/novedades`);
      setLista(r); setAnulando(null); setMotivo('');
      setMsg({ tono: 'ok', texto: 'Novedad anulada' });
      onCambio?.();
    } catch (err) {
      setMsg({ tono: 'error', texto: (err as Error).message });
    } finally {
      setEnviando(false);
    }
  }

  const set = (k: keyof ReturnType<typeof nueva>, v: string) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <section className={cls.card}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">Novedades ({lista.length})</h2>
        {!abierto && <button type="button" className={cls.btn} onClick={() => setAbierto(true)}>+ Registrar novedad</button>}
      </div>
      {msg && <Alerta tono={msg.tono} onClose={() => setMsg(null)}>{msg.texto}</Alerta>}

      {abierto && (
        <form onSubmit={registrar} className="mb-4 grid gap-3 rounded-md border border-sky-100 bg-sky-50/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo label="Tipo de novedad" error={errores['tipoNovedadId']} requerido>
            <select className={cls.input} value={form.tipoNovedadId} onChange={(e) => set('tipoNovedadId', e.target.value)} required>
              <option value="">—</option>
              {tiposNovedad.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </Campo>
          <Campo label="Fecha de la novedad" error={errores['fechaNovedad']} requerido>
            <input type="date" className={cls.input} value={form.fechaNovedad} max={hoyBogota()} onChange={(e) => set('fechaNovedad', e.target.value)} required />
          </Campo>
          <Campo label="Fecha de reporte" error={errores['fechaReporte']}>
            <input type="date" className={cls.input} value={form.fechaReporte} onChange={(e) => set('fechaReporte', e.target.value)} />
          </Campo>
          <Campo label="Soporte (radicado o enlace)" error={errores['soporte']}>
            <input className={cls.input} value={form.soporte} onChange={(e) => set('soporte', e.target.value)} />
          </Campo>
          <Campo label="Descripción" error={errores['descripcion']} className="sm:col-span-2 lg:col-span-4">
            <textarea className={cls.input} rows={2} value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} />
          </Campo>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
            <button className={cls.btn} disabled={enviando}>{enviando ? 'Registrando…' : 'Registrar'}</button>
            <button type="button" className={cls.btnSec} onClick={() => { setAbierto(false); setErrores({}); }}>Cancelar</button>
            <span className="text-xs text-slate-500">Los retiros y suspensiones cambian el estado del afiliado automáticamente.</span>
          </div>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr><th className={cls.th}>Fecha</th><th className={cls.th}>Tipo</th><th className={cls.th}>Descripción</th>
              <th className={cls.th}>Estado</th><th className={cls.th}>Registró</th><th className={cls.th}></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lista.map((n) => (
              <tr key={n.id} className={n.estado === 'ANULADA' ? 'opacity-50' : ''}>
                <td className={`${cls.td} whitespace-nowrap`}>{n.fechaNovedad}
                  {n.fechaReporte && <div className="text-xs text-slate-400">Rep. {n.fechaReporte}</div>}</td>
                <td className={cls.td}>{n.tipo}</td>
                <td className={cls.td}>
                  {n.descripcion}
                  {n.soporte && <div className="text-xs text-slate-500">Soporte: {n.soporte}</div>}
                  {n.motivoAnulacion && <div className="text-xs text-red-600">Anulada: {n.motivoAnulacion}</div>}
                </td>
                <td className={cls.td}><Badge tono={n.estado === 'ANULADA' ? 'error' : 'gris'}>{n.estado}</Badge></td>
                <td className={`${cls.td} text-xs text-slate-500`}>{n.creadoPor}<div>{n.creadoEn}</div></td>
                <td className={`${cls.td} whitespace-nowrap`}>
                  {n.estado !== 'ANULADA' && (anulando === n.id ? (
                    <div className="flex gap-1">
                      <input className={`${cls.input} w-48`} placeholder="Motivo de anulación" value={motivo}
                        onChange={(e) => setMotivo(e.target.value)} autoFocus />
                      <button type="button" className={cls.btnDanger} disabled={enviando || motivo.trim().length < 5} onClick={() => anular(n.id)}>Anular</button>
                      <button type="button" className={cls.btnSec} onClick={() => { setAnulando(null); setMotivo(''); }}>✕</button>
                    </div>
                  ) : (
                    <button type="button" className="text-xs font-medium text-red-600 hover:underline" onClick={() => setAnulando(n.id)}>Anular</button>
                  ))}
                </td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-sm text-slate-500">Sin novedades.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
