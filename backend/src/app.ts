import express from 'express';
import cors from 'cors';
import { offresRouter } from './modules/offres/offres.routes';
import { gestionnairesRouter } from './modules/gestionnaires/gestionnaires.routes';
import { demandesRouter } from './modules/demandes/demandes.routes';
import { fideliteRouter } from './modules/fidelite/fidelite.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { backofficeRouter } from './modules/backoffice.routes';
import { authRouter } from './modules/auth.routes';
import { gestionnaireErreurs } from './common/middleware/errorHandler';

export function creerApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Vérification de disponibilité (utilisée par l'orchestrateur / supervision)
  app.get('/v1/health', (_req, res) => {
    res.json({ statut: 'OK', horodatage: new Date().toISOString() });
  });

  // Toutes les routes sont préfixées par /v1 (cf. §3.6.1 — Versionnage)
  app.use('/v1', offresRouter);
  app.use('/v1', gestionnairesRouter);
  app.use('/v1', demandesRouter);
  app.use('/v1', fideliteRouter);
  app.use('/v1', notificationsRouter);
  app.use('/v1', auditRouter);
  app.use('/v1', backofficeRouter);
  app.use('/v1', authRouter);

  // Phase 1 (sécurisation du login) : POST /v1/dev/token (backend/src/modules/dev/dev.routes.ts)
  // a été supprimé et n'est plus monté ici. Les 4 acteurs (Administrateur, Superviseur,
  // Gestionnaire, Bénéficiaire) passent désormais tous par POST /v1/auth/register puis
  // POST /v1/auth/login (cf. auth.routes.ts), avec un mot de passe réellement vérifié côté
  // serveur (hash scrypt) — cf. NEXT_STEPS.md, Phase 1.

  // 404 générique pour toute route /v1 non reconnue
  app.use('/v1', (_req, res) => {
    res.status(404).json({
      code: 'RESSOURCE_INTROUVABLE',
      message: 'Ressource ou route inexistante',
      horodatage: new Date().toISOString(),
    });
  });

  // Gestionnaire d'erreurs global — doit être enregistré en dernier
  app.use(gestionnaireErreurs);

  return app;
}
