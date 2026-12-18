import { Router } from 'express';
import { authentifier, autoriser } from '../../common/middleware/auth';
import { lirePagination, envelopperCollection } from '../../common/utils/pagination';
import {
  creerTypeAbonnement,
  modifierTypeAbonnement,
  archiverTypeAbonnement,
  listerTypesAbonnement,
  creerPromotion,
  ajouterHistoriquePrix,
} from './offres.service';

export const offresRouter = Router();

// GET /v1/types-abonnement — Lister les types d'abonnement
offresRouter.get('/types-abonnement', authentifier, async (req, res, next) => {
  try {
    const pagination = lirePagination(req);
    const { donnees, total } = await listerTypesAbonnement(pagination);
    res.json(envelopperCollection(donnees, total, pagination));
  } catch (err) {
    next(err);
  }
});

// POST /v1/types-abonnement — UC-01
offresRouter.post(
  '/types-abonnement',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const type = await creerTypeAbonnement(req.body, { id: req.auth!.sub, role: req.auth!.role });
      res.status(201).json(type);
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /v1/types-abonnement/:id — UC-02
offresRouter.patch(
  '/types-abonnement/:id',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const type = await modifierTypeAbonnement(req.params.id, req.body, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(type);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/types-abonnement/:id/archiver — UC-03
offresRouter.post(
  '/types-abonnement/:id/archiver',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const type = await archiverTypeAbonnement(req.params.id, { id: req.auth!.sub, role: req.auth!.role });
      res.json(type);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/types-abonnement/:id/prix — ajouter un tarif et conserver l'historique (§3.3.3)
offresRouter.post('/types-abonnement/:id/prix', authentifier, autoriser('Administrateur'), async (req, res, next) => {
  try {
    const prix = await ajouterHistoriquePrix(req.params.id, Number(req.body.montant), String(req.body.devise || 'TND').toUpperCase(), { id: req.auth!.sub, role: req.auth!.role });
    res.status(201).json(prix);
  } catch (err) { next(err); }
});

// POST /v1/promotions — UC-04
offresRouter.post(
  '/promotions',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const promotion = await creerPromotion(req.body, { id: req.auth!.sub, role: req.auth!.role });
      res.status(201).json(promotion);
    } catch (err) {
      next(err);
    }
  }
);
