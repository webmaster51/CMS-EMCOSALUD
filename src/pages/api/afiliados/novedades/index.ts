// GET /api/afiliados/novedades?tipo=&estado=&desde=&hasta=&page=&pageSize=  -> todas las novedades
export const prerender = false;
import { api, json, RECURSOS } from '@/server/salud/http';
import { novedadListSchema } from '@/lib/validations/afiliado';
import { listNovedadesPaged } from '@/server/repositories/novedadRepository';

export const GET = api(RECURSOS.afiliados, async (ctx) =>
  json(await listNovedadesPaged(novedadListSchema.parse(Object.fromEntries(ctx.url.searchParams)))));
