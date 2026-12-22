import { z } from 'zod';

const vacio = (v: unknown) => (v === '' || v === undefined ? null : v);
const texto = () => z.string({ required_error: 'Obligatorio', invalid_type_error: 'Texto inválido' });
const mayus = (max: number) => texto().trim().max(max, `Máximo ${max} caracteres`).transform((s) => s.toUpperCase());

const idReq = (msg: string) => z.coerce.number({ invalid_type_error: msg }).int().positive(msg);
const idOpt = z.preprocess(vacio, z.coerce.number().int().positive().nullable());
const fechaOpt = z.preprocess(vacio, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').nullable());
const textoOpt = (max: number) => z.preprocess(vacio, mayus(max).nullable());
const documento = texto().trim()
  .transform((s) => s.replace(/[^0-9A-Za-z]/g, '').toUpperCase())
  .pipe(z.string().min(3, 'Documento muy corto').max(20, 'Documento muy largo'));

// ---------------------------------------------------------------------------
// Listado (query string). Tolerante: valores inválidos vuelven al valor por defecto.
// ---------------------------------------------------------------------------
export const afiliadoListSchema = z.object({
  q: z.string().trim().max(100).catch(''),
  convenio: z.string().max(60).catch(''),
  estado: z.string().max(60).catch(''),
  sitio: z.string().max(250).catch(''),
  derechos: z.enum(['', 'si', 'no']).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce.number().int().min(5).max(200).catch(25),
}).partial().transform((v) => ({
  q: v.q ?? '', convenio: v.convenio ?? '', estado: v.estado ?? '', sitio: v.sitio ?? '',
  derechos: v.derechos ?? '', page: v.page ?? 1, pageSize: v.pageSize ?? 25,
}));
export type AfiliadoListParams = z.output<typeof afiliadoListSchema>;

// ---------------------------------------------------------------------------
// Crear / editar afiliado
// ---------------------------------------------------------------------------
export const afiliadoSchema = z.object({
  tipoDocumentoId: idReq('Selecciona el tipo de documento'),
  numeroDocumento: documento,
  primerNombre: mayus(60).pipe(z.string().min(1, 'Obligatorio')),
  segundoNombre: textoOpt(60),
  primerApellido: mayus(60).pipe(z.string().min(1, 'Obligatorio')),
  segundoApellido: textoOpt(60),
  fechaNacimiento: fechaOpt,
  sexoId: idOpt,
  convenioId: idReq('Selecciona el convenio'),
  tipoAfiliadoId: idOpt,
  parentescoId: idOpt,
  cotizanteTipoDocumentoId: idOpt,
  cotizanteNumeroDocumento: z.preprocess(vacio, z.string().trim()
    .transform((s) => s.replace(/[^0-9A-Za-z]/g, '').toUpperCase()).nullable()),
  categoriaId: idOpt,
  planId: idOpt,
  sitioAtencionId: idOpt,
  fechaAfiliacion: fechaOpt,
  fechaExpiracion: fechaOpt,
  estadoAfiliacionId: idReq('Selecciona el estado'),
  telefonos: z.array(z.string().trim().regex(/^\d{7,15}$/, 'Teléfono inválido (solo números, 7 a 15 dígitos)')).max(5).default([]),
  email: z.preprocess(vacio, z.string().trim().toLowerCase().email('Correo inválido').nullable()),
  direccion: textoOpt(200),
  carnet: z.preprocess(vacio, z.string().trim().max(30).nullable()),
  /** Metadata libre (otras claves). Contacto/dirección/carnet se toman de los campos de arriba. */
  metadata: z.record(z.unknown()).default({}),
}).superRefine((d, ctx) => {
  if (d.fechaAfiliacion && d.fechaExpiracion && d.fechaExpiracion < d.fechaAfiliacion) {
    ctx.addIssue({ code: 'custom', path: ['fechaExpiracion'], message: 'No puede ser anterior a la fecha de afiliación' });
  }
  if (d.fechaNacimiento && d.fechaNacimiento < '1900-01-02') {
    ctx.addIssue({ code: 'custom', path: ['fechaNacimiento'], message: 'Fecha de nacimiento inválida' });
  }
  if (!!d.cotizanteTipoDocumentoId !== !!d.cotizanteNumeroDocumento) {
    ctx.addIssue({ code: 'custom', path: ['cotizanteNumeroDocumento'], message: 'Indica tipo y número del cotizante, o ninguno' });
  }
});
export type AfiliadoInput = z.output<typeof afiliadoSchema>;

// ---------------------------------------------------------------------------
// Novedades
// ---------------------------------------------------------------------------
export const novedadSchema = z.object({
  tipoNovedadId: idReq('Selecciona el tipo de novedad'),
  fechaNovedad: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  fechaReporte: fechaOpt,
  descripcion: z.preprocess(vacio, z.string().trim().max(2000).nullable()),
  soporte: z.preprocess(vacio, z.string().trim().max(300).nullable()),
});
export type NovedadInput = z.output<typeof novedadSchema>;

export const anularNovedadSchema = z.object({
  motivo: z.string().trim().min(5, 'Escribe el motivo (mínimo 5 caracteres)').max(500),
});

export const novedadListSchema = z.object({
  tipo: z.string().max(60).catch(''),
  estado: z.string().max(60).catch(''),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).catch(''),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).catch(''),
  page: z.coerce.number().int().min(1).catch(1),
  pageSize: z.coerce.number().int().min(5).max(200).catch(50),
}).partial().transform((v) => ({
  tipo: v.tipo ?? '', estado: v.estado ?? '', desde: v.desde ?? '', hasta: v.hasta ?? '',
  page: v.page ?? 1, pageSize: v.pageSize ?? 50,
}));
export type NovedadListParams = z.output<typeof novedadListSchema>;

// ---------------------------------------------------------------------------
// Parámetros
// ---------------------------------------------------------------------------
const codigo = z.string().trim().min(1, 'Obligatorio').max(60)
  .transform((s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, ''))
  .pipe(z.string().min(1, 'Código inválido'));

export const tipoParametroSchema = z.object({
  codigo,
  nombre: z.string().trim().min(1, 'Obligatorio').max(150),
  descripcion: z.preprocess(vacio, z.string().trim().max(500).nullable()),
  tipoPadreId: idOpt,
});
export type TipoParametroInput = z.output<typeof tipoParametroSchema>;

export const parametroSchema = z.object({
  id: idOpt.optional(),
  codigo,
  nombre: z.string().trim().min(1, 'Obligatorio').max(250),
  descripcion: z.preprocess(vacio, z.string().trim().max(500).nullable()),
  padreId: idOpt,
  orden: z.coerce.number().int().default(0),
  activo: z.boolean().default(true),
  vigenteDesde: fechaOpt,
  vigenteHasta: fechaOpt,
  metadata: z.record(z.unknown()).default({}),
}).refine((d) => !d.vigenteDesde || !d.vigenteHasta || d.vigenteHasta >= d.vigenteDesde,
  { path: ['vigenteHasta'], message: 'Debe ser posterior a "vigente desde"' });
export type ParametroInput = z.output<typeof parametroSchema>;

export const loteSchema = z.string().trim().min(3, 'Escribe el nombre del lote').max(60)
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9_]+/g, '_'));

// ---------------------------------------------------------------------------
// Importación: actualizar (por defecto) o reemplazar toda la base
// ---------------------------------------------------------------------------
export const importarSchema = z.object({
  lote: loteSchema,
  modo: z.enum(['actualizar', 'reemplazar']).catch('actualizar'),
  confirmacion: z.string().trim().optional(),
  motivo: z.preprocess(vacio, z.string().trim().max(300).nullable()),
}).superRefine((d, ctx) => {
  if (d.modo !== 'reemplazar') return;
  if (d.confirmacion?.toUpperCase() !== 'REEMPLAZAR') {
    ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Escribe REEMPLAZAR para confirmar' });
  }
  if (!d.motivo || d.motivo.length < 5) {
    ctx.addIssue({ code: 'custom', path: ['motivo'], message: 'Indica el motivo (ej: Base de noviembre 2026)' });
  }
});
export type ImportarInput = z.output<typeof importarSchema>;
