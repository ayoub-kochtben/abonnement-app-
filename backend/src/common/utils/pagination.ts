import { Request } from 'express';

export interface ParamsPagination {
  page: number;
  taille: number;
  skip: number;
}

/** Lit les paramètres page / taille de la requête (défaut page=1, taille=20). */
export function lirePagination(req: Request): ParamsPagination {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const taille = Math.min(100, Math.max(1, parseInt((req.query.taille as string) || '20', 10)));
  return { page, taille, skip: (page - 1) * taille };
}

export function envelopperCollection<T>(
  donnees: T[],
  total: number,
  { page, taille }: ParamsPagination
) {
  return {
    donnees,
    pagination: {
      page,
      taille,
      total,
      totalPages: Math.ceil(total / taille),
    },
  };
}
