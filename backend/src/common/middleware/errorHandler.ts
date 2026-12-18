import { Request, Response, NextFunction } from 'express';

export class ErreurMetier extends Error {
  constructor(public statusCode: number, public code: string, message: string) {
    super(message);
  }
}

/** Convertit toute erreur en réponse JSON structurée, sans exposer de détail technique sensible. */
export function gestionnaireErreurs(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ErreurMetier) {
    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      horodatage: new Date().toISOString(),
    });
  }

  console.error(err);
  return res.status(500).json({
    code: 'ERREUR_INTERNE',
    message: 'Anomalie technique',
    horodatage: new Date().toISOString(),
  });
}
