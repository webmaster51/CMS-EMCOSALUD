// GET /api/afiliados/:id/historial  -> bitácora de cambios del afiliado y sus novedades
export const prerender = false;
import { api, json, idParam, RECURSOS } from '@/server/salud/http';
import { listHistorial } from '@/server/repositories/afiliadoRepository';

export const GET = api(RECURSOS.afiliados, async (ctx) => json(await listHistorial(idParam(ctx.params['id']))));
