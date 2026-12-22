// Ficha del afiliado: estado de derechos + formulario + novedades + historial
import { useState } from 'react';
import type { AfiliadoDetalleDTO, CatalogosDTO, HistorialDTO, NovedadDTO } from '@/lib/dto/afiliado';
import AfiliadoForm from './AfiliadoForm';
import NovedadesPanel from './NovedadesPanel';
import { Alerta, Badge, RUTAS, apiFetch, cls } from './ui';

interface Props { detalle: AfiliadoDetalleDTO; novedades: NovedadDTO[]; catalogos: CatalogosDTO; recienCreado?: boolean | undefined }

export default function AfiliadoDetalle({ detalle: inicial, novedades, catalogos, recienCreado }: Props) {
  const [d, setD] = useState(inicial);
  const [version, setVersion] = useState(0);         // remonta el formulario cuando una novedad cambia el estado
  const [histKey, setHistKey] = useState(0);
  const e = d.estado;

  async function refrescar() {
    const nuevo = await apiFetch<AfiliadoDetalleDTO>(`${RUTAS.api}/${d.id}`);
    setD(nuevo); setVersion((v) => v + 1); setHistKey((k) => k + 1);
  }

  return (
    <div className="space-y-4">
      {recienCreado && <Alerta tono="ok">Afiliado creado correctamente.</Alerta>}

      <div className={`${cls.card} border-l-4 ${e.tieneDerechos ? 'border-l-emerald-500' : 'border-l-red-500'}`}>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <Dato label="Documento" valor={`${e.tipoDocumento} ${e.numeroDocumento}`} fuerte />
          <Dato label="Convenio" valor={e.convenio} />
          <Dato label="Tipo" valor={[e.tipoAfiliado, e.parentesco].filter(Boolean).join(' · ') || '—'} />
          <Dato label="Estado" valor={e.estadoAfiliacion} />
          <Dato label="Expira" valor={e.fechaExpiracion ?? '—'} />
          <div className="ml-auto"><Badge tono={e.tieneDerechos ? 'ok' : 'error'}>{e.mensaje}</Badge></div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Creado {d.creadoEn} por {d.creadoPor} · Última modificación {d.actualizadoEn} por {d.actualizadoPor}
        </p>
      </div>

      <AfiliadoForm key={version} catalogos={catalogos} afiliadoId={d.id} initial={d.form}
        onGuardado={(nuevo) => { setD(nuevo); setHistKey((k) => k + 1); }} />

      <NovedadesPanel afiliadoId={d.id} initial={novedades} tiposNovedad={catalogos['TIPO_NOVEDAD'] ?? []}
        onCambio={() => void refrescar()} />

      <Historial key={histKey} afiliadoId={d.id} />
    </div>
  );
}

function Dato({ label, valor, fuerte }: { label: string; valor: string; fuerte?: boolean }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-sm ${fuerte ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{valor}</div>
    </div>
  );
}

const OPS: Record<string, string> = { I: 'Creación', U: 'Modificación', D: 'Borrado' };

function Historial({ afiliadoId }: { afiliadoId: number }) {
  const [filas, setFilas] = useState<HistorialDTO[] | null>(null);
  const [error, setError] = useState('');

  async function cargar() {
    if (filas) return;
    try { setFilas(await apiFetch<HistorialDTO[]>(`${RUTAS.api}/${afiliadoId}/historial`)); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <details className={cls.card} onToggle={(ev) => (ev.currentTarget as HTMLDetailsElement).open && void cargar()}>
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">Historial de cambios</summary>
      <div className="mt-3">
        {error && <Alerta tono="error">{error}</Alerta>}
        {!filas && !error && <p className="text-sm text-slate-500">Cargando…</p>}
        {filas && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50"><tr>
                <th className={cls.th}>Fecha</th><th className={cls.th}>Usuario</th><th className={cls.th}>Acción</th><th className={cls.th}>Cambios</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((h, i) => (
                  <tr key={i}>
                    <td className={`${cls.td} whitespace-nowrap`}>{h.fecha}</td>
                    <td className={cls.td}>{h.usuario}</td>
                    <td className={cls.td}>{OPS[h.operacion]} {h.tabla === 'novedad' ? 'de novedad' : 'del afiliado'}</td>
                    <td className={cls.td}>
                      {h.cambios && <code className="block max-w-xl whitespace-pre-wrap break-all text-xs text-slate-500">{JSON.stringify(h.cambios)}</code>}
                    </td>
                  </tr>
                ))}
                {filas.length === 0 && <tr><td colSpan={4} className="px-3 py-4 text-sm text-slate-500">Sin cambios registrados.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </details>
  );
}
