// DTOs del módulo de afiliados (lo que viaja entre servidor y componentes React)

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OpcionDTO { id: number; codigo: string; nombre: string; padreId: number | null }

/** Catálogos para selects: { SEXO: [...], CONVENIO: [...], ... } */
export type CatalogosDTO = Record<string, OpcionDTO[]>;

export const TIPOS_CATALOGO_AFILIADO = [
  'TIPO_DOCUMENTO', 'SEXO', 'CONVENIO', 'TIPO_AFILIADO', 'PARENTESCO', 'CATEGORIA',
  'PLAN', 'DEPARTAMENTO', 'SITIO_ATENCION', 'ESTADO_AFILIACION', 'TIPO_NOVEDAD', 'ESTADO_NOVEDAD',
] as const;

export interface AfiliadoListItemDTO {
  id: number;
  tipoDocumento: string;
  numeroDocumento: string;
  nombreCompleto: string;
  edad: number | null;
  convenio: string;
  tipoAfiliado: string | null;
  parentesco: string | null;
  sitioAtencion: string | null;
  fechaExpiracion: string | null;
  estadoAfiliacion: string;
  tieneDerechos: boolean;
  mensaje: string;
  ultimaNovedad: string | null;
  fechaUltimaNovedad: string | null;
}

/** Campos editables del formulario. */
export interface AfiliadoFormDTO {
  tipoDocumentoId: number | null;
  numeroDocumento: string;
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string;
  segundoApellido: string | null;
  fechaNacimiento: string | null;
  sexoId: number | null;
  convenioId: number | null;
  tipoAfiliadoId: number | null;
  parentescoId: number | null;
  cotizanteTipoDocumentoId: number | null;
  cotizanteNumeroDocumento: string | null;
  categoriaId: number | null;
  planId: number | null;
  sitioAtencionId: number | null;
  fechaAfiliacion: string | null;
  fechaExpiracion: string | null;
  estadoAfiliacionId: number | null;
  telefonos: string[];
  email: string | null;
  direccion: string | null;
  carnet: string | null;
  metadata: Record<string, unknown>;
}

export interface AfiliadoDetalleDTO {
  id: number;
  form: AfiliadoFormDTO;
  estado: AfiliadoListItemDTO;
  creadoEn: string; creadoPor: string; actualizadoEn: string; actualizadoPor: string;
}

export interface NovedadDTO {
  id: number;
  afiliadoId: number;
  tipoDocumento: string;
  numeroDocumento: string;
  nombreCompleto: string;
  tipo: string;
  tipoCodigo: string;
  estado: string;
  convenio: string;
  fechaNovedad: string;
  fechaReporte: string | null;
  descripcion: string | null;
  soporte: string | null;
  motivoAnulacion: string | null;
  creadoPor: string;
  creadoEn: string;
}

export interface HistorialDTO {
  fecha: string;
  usuario: string;
  tabla: string;
  operacion: 'I' | 'U' | 'D';
  cambios: Record<string, unknown> | null;
}

export interface ResumenDTO { convenio: string; estadoAfiliacion: string; conDerechos: number; sinDerechos: number }

export interface TipoParametroDTO {
  id: number; codigo: string; nombre: string; descripcion: string | null;
  tipoPadreCodigo: string | null; esSistema: boolean; total: number;
  metadata: Record<string, unknown>;
}

export interface ParametroDTO {
  id: number; tipoParametroId: number; codigo: string; nombre: string; descripcion: string | null;
  padreId: number | null; padreNombre: string | null; orden: number; activo: boolean;
  vigenteDesde: string | null; vigenteHasta: string | null; metadata: Record<string, unknown>;
}

export interface ResultadoImportacionDTO {
  lote: string;
  modo: 'actualizar' | 'reemplazar';
  /** Solo en modo reemplazar: lo que había antes de cargar. */
  pacientesBorrados: number;
  novedadesBorradas: number;
  filasLeidas: number;
  pacientesNuevos: number;
  pacientesActualizados: number;
  novedadesCreadas: number;
  parametrosCreados: number;
  filasRechazadas: number;
}

/** Respuesta de error de la API. */
export interface ApiErrorDTO { error: string; fieldErrors?: Record<string, string[]> }
