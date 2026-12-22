/**
 * Matriz de permisos rol × recurso × acción.
 * Roles: `superadmin`, `editor`, `document_manager`, `content_manager`.
 * No vive en base de datos: es política de la aplicación.
 */
export type Role = 'superadmin' | 'editor' | 'document_manager' | 'content_manager' | 'afiliados_manager';

export const RESOURCES = [
  'dashboard',
  'blog',
  'boletines',
  'publicaciones',
  'capacitaciones',
  'certificados',
  'estados-financieros',
  'empresas',
  'multimedia',
  'banners',
  'popups',
  'portales',
  'usuarios',
  'configuracion',
  'auditoria',
  'afiliados',
  'parametros-salud',
  'afiliados-importar',
] as const;
export type Resource = (typeof RESOURCES)[number];

export type Action = 'view' | 'create' | 'update' | 'delete' | 'publish' | 'manage';

/** Recursos que solo el superadmin puede tocar. */
const SUPERADMIN_ONLY: ReadonlySet<Resource> = new Set([
  'empresas',
  'portales',
  'usuarios',
  'configuracion',
  'auditoria',
  'parametros-salud',
]);

/** Recursos de contenido que el editor gestiona por completo. */
const EDITOR_CONTENT: ReadonlySet<Resource> = new Set([
  'dashboard',
  'blog',
  'boletines',
  'publicaciones',
  'capacitaciones',
  'certificados',
  'estados-financieros',
  'multimedia',
  'banners',
  'popups',
]);

/** Recursos específicos para el Gestor de Contenido (Content Manager). */
const CONTENT_MANAGER_RESOURCES: ReadonlySet<Resource> = new Set([
  'dashboard',
  'blog',
  'boletines',
  'publicaciones',
  'multimedia',
  'banners',
  'popups',
  'capacitaciones',
]);

/** Recursos específicos para el Gestor de Documentos (Document Manager). */
const DOCUMENT_MANAGER_RESOURCES: ReadonlySet<Resource> = new Set([
  'dashboard',
  'certificados',
  'estados-financieros',
  'multimedia',
  'afiliados',
  'afiliados-importar',
]);

/** Recursos específicos para el Gestor de Afiliados (Afiliados Manager). */
const AFILIADOS_MANAGER_RESOURCES: ReadonlySet<Resource> = new Set([
  'afiliados',
  'afiliados-importar',
]);



export function can(role: Role, resource: Resource, _action: Action = 'view'): boolean {
  if (role === 'superadmin') return true;

  if (role === 'editor') {
    if (SUPERADMIN_ONLY.has(resource)) return false;
    return EDITOR_CONTENT.has(resource);
  }

  if (role === 'content_manager') {
    if (SUPERADMIN_ONLY.has(resource)) return false;
    return CONTENT_MANAGER_RESOURCES.has(resource);
  }

  if (role === 'document_manager') {
    if (SUPERADMIN_ONLY.has(resource)) return false;
    return DOCUMENT_MANAGER_RESOURCES.has(resource);
  }

  if (role === 'afiliados_manager') {
    if (SUPERADMIN_ONLY.has(resource)) return false;
    return AFILIADOS_MANAGER_RESOURCES.has(resource);
  }

  return false;
}

export function assertCan(role: Role, resource: Resource, action: Action = 'view'): void {
  if (!can(role, resource, action)) {
    throw new PermissionError(role, resource, action);
  }
}

export class PermissionError extends Error {
  readonly status = 403;
  constructor(
    readonly role: Role,
    readonly resource: Resource,
    readonly action: Action,
  ) {
    super(`El rol "${role}" no puede "${action}" sobre "${resource}".`);
    this.name = 'PermissionError';
  }
}