import { Router } from 'express';
import { authentifier, autoriser } from '../../common/middleware/auth';
import { lirePagination, envelopperCollection } from '../../common/utils/pagination';
import {
  souscrireDemande,
  payerEnLigne,
  encaisserHorsLigne,
  confirmerEncaissementHorsLigne,
  reconcilierEncaissements,
  reaffecterDemande,
  upgraderAbonnement,
  downgraderAbonnement,
  listerAbonnementsBeneficiaire,
  listerDemandesBeneficiaire,
} from './demandes.service';

export const demandesRouter = Router();

// GET /v1/abonnements/mine — PARTIE C : abonnements du bénéficiaire authentifié
// NB : déclarée avant les routes /abonnements/:id/... pour que "mine" ne soit pas
// interprété comme un paramètre :id.
demandesRouter.get(
  '/abonnements/mine',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const pagination = lirePagination(req);
      const { donnees, total } = await listerAbonnementsBeneficiaire(req.auth!.sub, pagination);
      res.json(envelopperCollection(donnees, total, pagination));
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/demandes-abonnement/mine — PARTIE C : demandes du bénéficiaire authentifié (paginé)
demandesRouter.get(
  '/demandes-abonnement/mine',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const pagination = lirePagination(req);
      const { donnees, total } = await listerDemandesBeneficiaire(req.auth!.sub, pagination);
      res.json(envelopperCollection(donnees, total, pagination));
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/demandes-abonnement — UC-14
demandesRouter.post(
  '/demandes-abonnement',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const demande = await souscrireDemande(req.body);
      res.status(201).json(demande);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/demandes-abonnement/:id/paiement-enligne — UC-15
demandesRouter.post(
  '/demandes-abonnement/:id/paiement-enligne',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const cleIdempotence = req.header('Idempotency-Key');
      const paiement = await payerEnLigne(req.params.id, req.body.methode, cleIdempotence);
      res.status(201).json(paiement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/demandes-abonnement/:id/paiement-horsligne — UC-16
demandesRouter.post(
  '/demandes-abonnement/:id/paiement-horsligne',
  authentifier,
  autoriser('Gestionnaire'),
  async (req, res, next) => {
    try {
      const paiement = await encaisserHorsLigne(req.params.id, req.body);
      res.status(201).json(paiement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/paiements/:id/confirmer — confirmation d'un encaissement hors-ligne (UC-20)
demandesRouter.post(
  '/paiements/:id/confirmer',
  authentifier,
  autoriser('Gestionnaire'),
  async (req, res, next) => {
    try {
      const paiement = await confirmerEncaissementHorsLigne(req.params.id, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(paiement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/reconciliations — UC-17 (peut aussi être déclenché par l'ordonnanceur)
demandesRouter.post(
  '/reconciliations',
  authentifier,
  autoriser('Systeme', 'Superviseur'),
  async (req, res, next) => {
    try {
      const reconciliation = await reconcilierEncaissements(
        req.body.gestionnaireId,
        new Date(req.body.date ?? Date.now()),
        { id: req.auth!.sub, role: req.auth!.role }
      );
      res.status(201).json(reconciliation);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/demandes-abonnement/:id/reaffecter — UC-19
demandesRouter.post(
  '/demandes-abonnement/:id/reaffecter',
  authentifier,
  autoriser('Administrateur', 'Superviseur'),
  async (req, res, next) => {
    try {
      const demande = await reaffecterDemande(req.params.id, req.body.nouveauGestionnaireId, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(demande);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements/:id/upgrade — UC-21
demandesRouter.post(
  '/abonnements/:id/upgrade',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const abonnement = await upgraderAbonnement(req.params.id, req.body.nouveauTypeId);
      res.json(abonnement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements/:id/downgrade — UC-22
demandesRouter.post(
  '/abonnements/:id/downgrade',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const resultat = await downgraderAbonnement(req.params.id, req.body.nouveauTypeId);
      res.json(resultat);
    } catch (err) {
      next(err);
    }
  }
);
