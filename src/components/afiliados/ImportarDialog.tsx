import { useState, type FormEvent } from 'react';
import type { ResultadoImportacionDTO } from '@/lib/dto/afiliado';
import { Alerta, ApiError, Campo, RUTAS, apiFetch, cls } from './ui';

interface Props { abierto: boolean; onClose: () => void; onImportado: (r: ResultadoImportacionDTO) => void }
type Modo = 'actualizar' | 'reemplazar';

const mesActual = () => new Date().toLocaleDateString('es-CO', { month: 'long', year: 'numeric', timeZone: 'America/Bogota' });

export default function ImportarDialog({ abierto, onClose, onImportado }: Props) {
  const [lote, setLote] = useState(() => `FERRO_PUERTOS_${new Date().toISOString().slice(0, 7).replace('-', '_')}`);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [modo, setModo] = useState<Modo>('actualizar');
  const [confirmacion, setConfirmacion] = useState('');
  const [motivo, setMotivo] = useState(() => `Base de ${mesActual()}`);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [res, setRes] = useState<ResultadoImportacionDTO | null>(null);

  if (!abierto) return null;
  const reemplazar = modo === 'reemplazar';
  const confirmado = !reemplazar || (confirmacion.trim().toUpperCase() === 'REEMPLAZAR' && motivo.trim().length >= 5);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!archivo) { setError('Selecciona un archivo'); return; }
    setCargando(true); setError(''); setErrores({}); setRes(null);
    const fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('lote', lote);
    fd.append('modo', modo);
    if (reemplazar) { fd.append('confirmacion', confirmacion); fd.append('motivo', motivo); }
    try {
      const r = await apiFetch<ResultadoImportacionDTO>(`${RUTAS.api}/importar`, { method: 'POST', body: fd });
      setRes(r); setConfirmacion(''); setModo('actualizar');
      onImportado(r);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrores(err.fieldErrors);
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  const opcion = (valor: Modo, titulo: string, texto: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm ${modo === valor
      ? (valor === 'reemplazar' ? 'border-red-400 bg-red-50' : 'border-sky-400 bg-sky-50')
      : 'border-slate-200 hover:bg-slate-50'}`}>
      <input type="radio" name="modo" className="mt-0.5" checked={modo === valor} disabled={cargando}
        onChange={() => { setModo(valor); setError(''); setErrores({}); }} />
      <span>
        <span className={`block font-medium ${valor === 'reemplazar' ? 'text-red-700' : 'text-slate-800'}`}>{titulo}</span>
        <span className="block text-xs text-slate-500">{texto}</span>
      </span>
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4" onClick={() => !cargando && onClose()}>
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-semibold text-slate-800">Carga masiva de afiliados</h2>
          <button type="button" onClick={onClose} disabled={cargando} className="text-slate-400 hover:text-slate-600" aria-label="Cerrar">✕</button>
        </div>
        <form onSubmit={enviar} className="space-y-4 px-5 py-4">
          {error && <Alerta tono="error">{error}</Alerta>}
          {res && (
            <Alerta tono="ok">
              <strong>Lote {res.lote}</strong>{res.modo === 'reemplazar' && <> · base reemplazada</>}
              {res.modo === 'reemplazar' && (
                <div>Se borraron {res.pacientesBorrados.toLocaleString('es-CO')} afiliados y {res.novedadesBorradas.toLocaleString('es-CO')} novedades anteriores.</div>
              )}
              <div>
                {res.filasLeidas.toLocaleString('es-CO')} filas leídas · {res.pacientesNuevos.toLocaleString('es-CO')} nuevos ·{' '}
                {res.pacientesActualizados.toLocaleString('es-CO')} actualizados · {res.novedadesCreadas} novedades ·{' '}
                <strong>{res.filasRechazadas} rechazadas</strong>
              </div>
              {res.parametrosCreados > 0 && (
                <div className="mt-1">Se crearon {res.parametrosCreados} parámetros nuevos; revísalos en{' '}
                  <a className="underline" href={RUTAS.parametros}>Parámetros</a>.</div>
              )}
            </Alerta>
          )}

          <Campo label="Archivo (.xlsx o .csv)" requerido>
            <input type="file" accept=".xlsx,.csv" className={cls.input} disabled={cargando}
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
          </Campo>
          <Campo label="Nombre del lote" requerido error={errores['lote']}>
            <input className={cls.input} value={lote} disabled={cargando} onChange={(e) => setLote(e.target.value)} />
          </Campo>

          <fieldset className="space-y-2">
            <legend className={cls.label}>¿Qué hacer con la base actual?</legend>
            {opcion('actualizar', 'Actualizar la base',
              'Crea los afiliados nuevos y actualiza los que ya existen. No borra a nadie; conserva novedades y datos agregados en el CMS.')}
            {opcion('reemplazar', 'Reemplazar toda la base',
              'Borra TODOS los afiliados y sus novedades y carga el archivo desde cero. Úsalo con la base mensual completa.')}
          </fieldset>

         {reemplazar && (
            <div className="space-y-3 rounded-md border border-red-200 bg-red-50/60 p-3">
              <p className="text-sm text-red-800">
                Se borrarán <strong>todos los afiliados, sus novedades y los datos que se hayan editado en el CMS</strong>.
                Los parámetros se conservan. Si la carga falla, no se borra nada.
              </p>
              <p className="text-xs text-red-700">
                Recomendado antes de continuar:{' '}
                <a className="font-medium underline" href={`${RUTAS.api}/exportar?recurso=afiliados&formato=xlsx`}>descargar copia de afiliados</a>
                {' · '}
                <a className="font-medium underline" href={`${RUTAS.api}/exportar?recurso=novedades&formato=xlsx`}>descargar copia de novedades</a>
              </p>
              <Campo label="Motivo" requerido error={errores['motivo']}>
                <input className={cls.input} value={motivo} disabled={cargando} onChange={(e) => setMotivo(e.target.value)} />
              </Campo>
              <Campo label='Escribe "REEMPLAZAR" para confirmar' requerido error={errores['confirmacion']}>
                <input className={cls.input} value={confirmacion} disabled={cargando} autoComplete="off"
                  onChange={(e) => setConfirmacion(e.target.value)} placeholder="REEMPLAZAR" />
              </Campo>
            </div>
          )}

          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
            <li>Mismos encabezados de la base (TIP_DOC_AF, DOC_AF, APELL1, NOMB1, EMPRESA, ESTADO son obligatorios).{' '}
              <a className={cls.btnLink} href={`${RUTAS.api}/exportar?recurso=plantilla`}>Descargar plantilla</a></li>
            <li>OBSERVACION se convierte en novedades históricas.</li>
            <li>Todo en una transacción: si algo falla, la base queda como estaba.</li>
          </ul>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className={cls.btnSec} onClick={onClose} disabled={cargando}>{res ? 'Cerrar' : 'Cancelar'}</button>
            <button className={reemplazar ? cls.btnDanger : cls.btn} disabled={cargando || !archivo || !confirmado}>
              {cargando ? (reemplazar ? 'Reemplazando…' : 'Importando…') : (reemplazar ? 'Borrar y cargar' : 'Importar')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
