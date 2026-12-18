import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type Role =
  | 'Beneficiaire'
  | 'Gestionnaire'
  | 'Superviseur'
  | 'Administrateur'
  | 'Systeme';

export interface AuthPayload {
  sub: string; // id de l'utilisateur (référence module Authentification)
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

/**
 * Vérifie le jeton porteur (JWT) émis par le module Authentification externe.
 * Le module Abonnements ne fait que lire l'identité (sub) et le rôle.
 */
export function authentifier(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      code: 'JETON_MANQUANT',
      message: "Jeton d'authentification absent ou invalide",
      horodatage: new Date().toISOString(),
    });
  }

  const token = header.substring('Bearer '.length);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    req.auth = payload;
    next();
  } catch {
    return res.status(401).json({
      code: 'JETON_INVALIDE',
      message: "Jeton d'authentification absent ou invalide",
      horodatage: new Date().toISOString(),
    });
  }
}

/** Contrôle d'accès basé sur les rôles (cf. §3.7 du rapport) */
export function autoriser(...rolesAutorises: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth || !rolesAutorises.includes(req.auth.role)) {
      return res.status(403).json({
        code: 'ACCES_REFUSE',
        message: 'Action réservée à un autre rôle',
        horodatage: new Date().toISOString(),
      });
    }
    next();
  };
}
