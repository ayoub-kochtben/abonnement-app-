import { Router } from 'express';
import { authentifier, autoriser } from '../../common/middleware/auth';
import {
  activerEssaiGratuit,
  souscrireEngagementAnnuel,
  convertirPointsFidelite,
  genererCodeParrainagePourBeneficiaire,
  souscrireAvecCodeParrainage,
  mettreEnPause,
  souscrireAbonnementGroupe,
  ajouterMembreGroupe,
  consulterAbonnementGroupe,
  consulterSoldeFidelite,
} from './fidelite.service';

export const fideliteRouter = Router();

// GET /v1/fidelite/mon-solde — PARTIE C
fideliteRouter.get(
  '/fidelite/mon-solde',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const solde = await consulterSoldeFidelite(req.auth!.sub);
      res.json(solde);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements/:id/essai — UC-25
fideliteRouter.post(
  '/abonnements/:id/essai',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const abonnement = await activerEssaiGratuit(req.body.beneficiaireId, req.body.typeAbonnementId);
      res.status(201).json(abonnement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements/:id/engagement-annuel — UC-26
fideliteRouter.post(
  '/abonnements/:id/engagement-annuel',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const abonnement = await souscrireEngagementAnnuel(req.params.id);
      res.json(abonnement);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/fidelite/points/convertir — UC-27
fideliteRouter.post(
  '/fidelite/points/convertir',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const resultat = await convertirPointsFidelite(req.auth!.sub, req.body.points);
      res.json(resultat);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/fidelite/parrainage/code — UC-28
fideliteRouter.post(
  '/fidelite/parrainage/code',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const code = await genererCodeParrainagePourBeneficiaire(req.auth!.sub);
      res.status(201).json(code);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/fidelite/parrainage/utiliser — UC-29
fideliteRouter.post(
  '/fidelite/parrainage/utiliser',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const parrainage = await souscrireAvecCodeParrainage(req.body.code, req.auth!.sub);
      res.status(201).json(parrainage);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements/:id/pause — UC-30
fideliteRouter.post(
  '/abonnements/:id/pause',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const pause = await mettreEnPause(req.params.id, req.body.dureeJours);
      res.status(201).json(pause);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements-groupes — UC-31
fideliteRouter.post(
  '/abonnements-groupes',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const groupe = await souscrireAbonnementGroupe(req.body);
      res.status(201).json(groupe);
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/abonnements-groupes/:id — UC-31 (détail + membres, nécessaire à l'écran mobile)
fideliteRouter.get(
  '/abonnements-groupes/:id',
  authentifier,
  autoriser('Beneficiaire', 'Gestionnaire', 'Superviseur', 'Administrateur'),
  async (req, res, next) => {
    try {
      const groupe = await consulterAbonnementGroupe(req.params.id);
      res.json(groupe);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/abonnements-groupes/:id/membres — ajout d'un bénéficiaire secondaire
fideliteRouter.post(
  '/abonnements-groupes/:id/membres',
  authentifier,
  autoriser('Beneficiaire'),
  async (req, res, next) => {
    try {
      const membre = await ajouterMembreGroupe(req.params.id, req.body.beneficiaireSecondaireId);
      res.status(201).json(membre);
    } catch (err) {
      next(err);
    }
  }
);
