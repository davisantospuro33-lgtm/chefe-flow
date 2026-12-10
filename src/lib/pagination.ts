import { z } from "zod";

/**
 * Paginação e limites — ORDEM 11 (§12).
 *
 * Toda listagem futura usa estes limites: nenhuma consulta carrega todos os
 * profissionais quando só um registro é necessário; o tamanho máximo de
 * página é 100.
 */
export const PageParamsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type PageParams = z.infer<typeof PageParamsSchema>;

export function parsePageParams(input: unknown): PageParams {
  return PageParamsSchema.parse(input);
}

export function toOffsetLimit(params: PageParams): { offset: number; limit: number } {
  return { offset: (params.page - 1) * params.pageSize, limit: params.pageSize };
}

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function paginate<T>(items: readonly T[], params: PageParams): PageResult<T> {
  const { offset, limit } = toOffsetLimit(params);
  const totalPages = Math.max(1, Math.ceil(items.length / params.pageSize));
  return {
    items: items.slice(offset, offset + limit),
    page: params.page,
    pageSize: params.pageSize,
    total: items.length,
    totalPages,
    hasNext: params.page < totalPages,
    hasPrev: params.page > 1,
  };
}
