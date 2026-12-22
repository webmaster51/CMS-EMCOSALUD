import { useState, type FormEvent } from 'react';
import type { AfiliadoDetalleDTO, AfiliadoFormDTO, CatalogosDTO, OpcionDTO } from '@/lib/dto/afiliado';
import { Alerta, ApiError, Campo, RUTAS, apiFetch, cls } from './ui';

const VACIO: AfiliadoFormDTO = {
  tipoDocumentoId: null, numeroDocumento: '', primerNombre: '', segundoNombre: null, primerApellido: '',
  segundoApellido: null, fechaNacimiento: null, sexoId: null, convenioId: null, tipoAfiliadoId: null,
  parentescoId: null, cotizanteTipoDocumentoId: null, cotizanteNumeroDocumento: null, categoriaId: null,
  planId: null, sitioAtencionId: null, fechaAfiliacion: null, fechaExpiracion: null, estadoAfiliacionId: null,
  telefonos: [], email: null, direccion: null, carnet: null, metadata: {},
};

interface Props {
  catalogos: CatalogosDTO;
  /** Si viene, el formulario edita ese afiliado; si no, crea uno nuevo. */
  afiliadoId?: number | undefined;
  initial?: AfiliadoFormDTO | undefined;
  onGuardado?: ((d: AfiliadoDetalleDTO) => void) | undefined;
}

export default function AfiliadoForm({ catalogos, afiliadoId, initial, onGuardado }: Props) {
  const [f, setF] = useState<AfiliadoFormDTO>(() => {
    const base = initial ?? {
      ...VACIO,
      tipoDocumentoId: catalogos['TIPO_DOCUMENTO']?.find((o) => o.codigo === 'CC')?.id ?? null,
      estadoAfiliacionId: catalogos['ESTADO_AFILIACION']?.find((o) => o.codigo === 'ACTIVO')?.id ?? null,
    };
    return base;
  });
  const [telefonos, setTelefonos] = useState((initial?.telefonos ?? []).join(', '));
  const [metaTxt, setMetaTxt] = useState(() => JSON.stringify(initial?.metadata ?? {}, null, 2));
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const editando = !!afiliadoId;

  const set = <K extends keyof AfiliadoFormDTO>(k: K, v: AfiliadoFormDTO[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errores[k]) setErrores(({ [k]: _, ...resto }) => resto);
  };
  const setId = (k: keyof AfiliadoFormDTO) => (v: string) => set(k, (v ? Number(v) : null) as never);
  const setTxt = (k: keyof AfiliadoFormDTO) => (v: string) => set(k, (v === '' ? null : v) as never);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMsg(null); setErrores({});
    let metadata: Record<string, unknown>;
    try {
      metadata = JSON.parse(metaTxt || '{}');
      if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw new Error();
    } catch {
      setErrores({ metadata: ['Debe ser un objeto JSON válido { }'] });
      return;
    }
    const body = { ...f, metadata, telefonos: telefonos.split(/[\s,;|]+/).filter(Boolean) };
    setGuardando(true);
    try {
      if (editando) {
        const d = await apiFetch<AfiliadoDetalleDTO>(`${RUTAS.api}/${afiliadoId}`, { method: 'PUT', body: JSON.stringify(body) });
        setF(d.form); setTelefonos(d.form.telefonos.join(', ')); setMetaTxt(JSON.stringify(d.form.metadata, null, 2));
        setMsg({ tono: 'ok', texto: 'Cambios guardados' });
        onGuardado?.(d);
      } else {
        const { id } = await apiFetch<{ id: number }>(RUTAS.api, { method: 'POST', body: JSON.stringify(body) });
        window.location.href = `${RUTAS.afiliados}/${id}?creado=1`;
      }
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) setErrores(err.fieldErrors);
      setMsg({ tono: 'error', texto: (err as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  const sel = (k: keyof AfiliadoFormDTO, tipo: string, label: string, opts: { requerido?: boolean | undefined; conCodigo?: boolean | undefined } = {}) => (
    <Campo label={label} error={errores[k]} requerido={opts.requerido}>
      <select className={cls.input} value={(f[k] as number | null) ?? ''} onChange={(e) => setId(k)(e.target.value)} required={opts.requerido}>
        <option value="">—</option>
        {(catalogos[tipo] ?? []).map((o) => <option key={o.id} value={o.id}>{opts.conCodigo ? `${o.codigo} · ${o.nombre}` : o.nombre}</option>)}
      </select>
    </Campo>
  );
  const txt = (k: keyof AfiliadoFormDTO, label: string, props: Record<string, unknown> = {}) => (
    <Campo label={label} error={errores[k]} requerido={!!props['required']}>
      <input className={cls.input} value={(f[k] as string | null) ?? ''} onChange={(e) => setTxt(k)(e.target.value)} {...props} />
    </Campo>
  );

  // Sitios agrupados por departamento
  const deptos = new Map((catalogos['DEPARTAMENTO'] ?? []).map((d) => [d.id, d.nombre]));
  const sitiosPorDepto = (catalogos['SITIO_ATENCION'] ?? []).reduce<Record<string, OpcionDTO[]>>((acc, s) => {
    const d = deptos.get(s.padreId ?? -1) ?? 'Otros';
    (acc[d] ??= []).push(s);
    return acc;
  }, {});

  return (
    <form onSubmit={guardar} className="space-y-4" noValidate>
      {msg && <Alerta tono={msg.tono} onClose={() => setMsg(null)}>{msg.texto}</Alerta>}

      <section className={cls.card}>
        <h2 className="mb-3 text-sm font-semibold text-slate-800">Identificación</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sel('tipoDocumentoId', 'TIPO_DOCUMENTO', 'Tipo de documento', { requerido: true, conCodigo: true })}
          {txt('numeroDocumento', 'Número de documento', { required: true, inputMode: 'numeric' })}
          {txt('fechaNacimiento', 'Fecha de nacimiento', { type: 'date' })}
          {sel('sexoId', 'SEXO', 'Sexo')}
          {txt('primerNombre', 'Primer nombre', { required: true })}
          {txt('segundoNombre', 'Segundo nombre')}
          {txt('primerApellido', 'Primer apellido', { required: true })}
          {txt('segundoApellido', 'Segundo apellido')}
        </div>
      </section>

      <section className={cls.card}>
        <h2 className="mb-3 text-sm font-semibold text-slate-800">Afiliación</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sel('convenioId', 'CONVENIO', 'Convenio', { requerido: true })}
          {sel('estadoAfiliacionId', 'ESTADO_AFILIACION', 'Estado de afiliación', { requerido: true })}
          {txt('fechaAfiliacion', 'Fecha de afiliación', { type: 'date' })}
          {txt('fechaExpiracion', 'Fecha de expiración', { type: 'date' })}
          {sel('tipoAfiliadoId', 'TIPO_AFILIADO', 'Tipo de afiliado')}
          <div className="sm:col-span-2 lg:col-span-3">{sel('parentescoId', 'PARENTESCO', 'Parentesco', { conCodigo: true })}</div>
          {sel('categoriaId', 'CATEGORIA', 'Categoría')}
          {sel('planId', 'PLAN', 'Plan')}
          <Campo label="Sitio de atención" error={errores['sitioAtencionId']}>
            <select className={cls.input} value={f.sitioAtencionId ?? ''} onChange={(e) => setId('sitioAtencionId')(e.target.value)}>
              <option value="">—</option>
              {Object.entries(sitiosPorDepto).map(([d, sitios]) => (
                <optgroup key={d} label={d}>{sitios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</optgroup>
              ))}
            </select>
          </Campo>
          {sel('cotizanteTipoDocumentoId', 'TIPO_DOCUMENTO', 'Tipo doc. cotizante', { conCodigo: true })}
          {txt('cotizanteNumeroDocumento', 'Documento del cotizante', { inputMode: 'numeric' })}
        </div>
      </section>

      <section className={cls.card}>
        <h2 className="mb-3 text-sm font-semibold text-slate-800">Contacto</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo label="Teléfonos (separados por coma)" error={errores['telefonos']}>
            <input className={cls.input} value={telefonos} onChange={(e) => setTelefonos(e.target.value)} />
          </Campo>
          {txt('email', 'Correo', { type: 'email' })}
          <div className="sm:col-span-2">{txt('direccion', 'Dirección')}</div>
          {txt('carnet', 'Carnet')}
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-xs font-medium text-slate-500">Datos adicionales (metadata JSON)</summary>
          <textarea className={`${cls.input} mt-2 font-mono text-xs`} rows={8} value={metaTxt} onChange={(e) => setMetaTxt(e.target.value)} />
          {errores['metadata'] && <span className="text-xs text-red-600">{errores['metadata'][0]}</span>}
          <p className="mt-1 text-xs text-slate-400">Teléfonos, correo, dirección y carnet se toman de los campos de arriba al guardar.</p>
        </details>
      </section>

      <div className="flex justify-end gap-2">
        <a href={RUTAS.afiliados} className={cls.btnSec}>{editando ? 'Volver' : 'Cancelar'}</a>
        <button className={cls.btn} disabled={guardando}>{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear afiliado'}</button>
      </div>
    </form>
  );
}
