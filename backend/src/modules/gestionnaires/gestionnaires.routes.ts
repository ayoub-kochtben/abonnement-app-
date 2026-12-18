import { Router } from 'express';
import { authentifier, autoriser } from '../../common/middleware/auth';
import { prisma } from '../../prisma';
import { ErreurMetier } from '../../common/middleware/errorHandler';
import { lirePagination, envelopperCollection } from '../../common/utils/pagination';
import {
  deposerCandidature,
  enregistrerAvisCandidature,
  validerCandidature,
  creerCompteGestionnaireDirect,
  certifierGestionnaireStagiaire,
  consulterIndicateursMentorat,
  listerPortefeuilleGestionnaire,
  listerAffectationsGestionnaire,
  reaffecterPortefeuille,
  signalerZonesSaturees,
  scinderZone,
  validerAffectationExceptionnelle,
  listerAffectationsExceptionnelles,
  creerZone,
  listerZones,
  affecterZoneBeneficiaire,
  definirRegionGestionnaire,
} from './gestionnaires.service';

export const gestionnairesRouter = Router();

// POST /v1/zones — créer une zone géographique/secteur (référentiel UC-09/UC-13/UC-18)
gestionnairesRouter.post('/zones', authentifier, autoriser('Administrateur'), async (req, res, next) => {
  try {
    const zone = await creerZone(req.body, { id: req.auth!.sub, role: req.auth!.role });
    res.status(201).json(zone);
  } catch (err) {
    next(err);
  }
});

// GET /v1/zones — lister les zones (paginé), avec nombre de bénéficiaires rattachés
gestionnairesRouter.get('/zones', authentifier, async (req, res, next) => {
  try {
    const pagination = lirePagination(req);
    const { donnees, total } = await listerZones(pagination);
    res.json(envelopperCollection(donnees, total, pagination));
  } catch (err) {
    next(err);
  }
});

// POST /v1/beneficiaires/:id/zone — rattacher un bénéficiaire à une zone, corps { zoneId }
gestionnairesRouter.post(
  '/beneficiaires/:id/zone',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const beneficiaire = await affecterZoneBeneficiaire(req.params.id, req.body.zoneId, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(beneficiaire);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/gestionnaires/:id/region — définir la région opérationnelle, corps { region }
gestionnairesRouter.post(
  '/gestionnaires/:id/region',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const gestionnaire = await definirRegionGestionnaire(req.params.id, req.body.region, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(gestionnaire);
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/gestionnaires/mon-portefeuille — PARTIE C (paginé)
// NB : déclarée avant /gestionnaires/:id/... pour éviter toute capture par un paramètre.
gestionnairesRouter.get(
  '/gestionnaires/mon-portefeuille',
  authentifier,
  autoriser('Gestionnaire'),
  async (req, res, next) => {
    try {
      const pagination = lirePagination(req);
      const { donnees, total } = await listerPortefeuilleGestionnaire(req.auth!.sub, pagination);
      res.json(envelopperCollection(donnees, total, pagination));
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/affectations/exceptionnelles — §3.7 : affectations en attente de validation
gestionnairesRouter.get(
  '/affectations/exceptionnelles',
  authentifier,
  autoriser('Superviseur', 'Administrateur'),
  async (req, res, next) => {
    try {
      const pagination = lirePagination(req);
      const { donnees, total } = await listerAffectationsExceptionnelles(pagination);
      res.json(envelopperCollection(donnees, total, pagination));
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/affectations/:id/valider — §3.7 : un Superviseur (ou Administrateur) valide ou
// rejette une affectation Exceptionnelle. Corps attendu : { decision: 'Validee' | 'Rejetee', commentaire? }
gestionnairesRouter.post(
  '/affectations/:id/valider',
  authentifier,
  autoriser('Superviseur', 'Administrateur'),
  async (req, res, next) => {
    try {
      const resultat = await validerAffectationExceptionnelle(
        req.params.id,
        req.body.decision,
        { id: req.auth!.sub, role: req.auth!.role },
        req.body.commentaire
      );
      res.json(resultat);
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/candidatures/mes-affectations — PARTIE E (mobile) : UC-10, dossiers de candidature
// affectés au gestionnaire traitant connecté (paginé). Déclarée avant /candidatures/:id/score :
// chemins distincts (segment final différent), donc pas de conflit réel, mais on garde la même
// convention de placement que /gestionnaires/mon-portefeuille un peu plus haut dans ce fichier.
gestionnairesRouter.get(
  '/candidatures/mes-affectations',
  authentifier,
  autoriser('Gestionnaire'),
  async (req, res, next) => {
    try {
      const pagination = lirePagination(req);
      const { donnees, total } = await listerAffectationsGestionnaire(req.auth!.sub, pagination);
      res.json(envelopperCollection(donnees, total, pagination));
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/candidatures — UC-06 / UC-07
gestionnairesRouter.post(
  '/candidatures',
  authentifier,
  autoriser('Beneficiaire', 'Gestionnaire', 'Superviseur'),
  async (req, res, next) => {
    try {
      const candidature = await deposerCandidature(req.body);
      res.status(201).json(candidature);
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/candidatures/:id/score — UC-08
gestionnairesRouter.get('/candidatures/:id/score', authentifier, async (req, res, next) => {
  try {
    const candidature = await prisma.candidatureGestionnaire.findUnique({
      where: { id: req.params.id },
      include: { notes: true },
    });
    if (!candidature) {
      throw new ErreurMetier(404, 'CANDIDATURE_INTROUVABLE', 'Dossier de candidature introuvable');
    }
    res.json(candidature);
  } catch (err) {
    next(err);
  }
});

// POST /v1/candidatures/:id/avis — UC-10
gestionnairesRouter.post(
  '/candidatures/:id/avis',
  authentifier,
  autoriser('Gestionnaire'),
  async (req, res, next) => {
    try {
      const candidature = await enregistrerAvisCandidature(req.params.id, req.body.avis, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(candidature);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/candidatures/:id/decision — UC-11
gestionnairesRouter.post(
  '/candidatures/:id/decision',
  authentifier,
  autoriser('Superviseur', 'Administrateur'),
  async (req, res, next) => {
    try {
      const resultat = await validerCandidature(
        req.params.id,
        req.body.decision,
        { id: req.auth!.sub, role: req.auth!.role },
        req.body.mentorId,
        req.body.dureeMentoratJours
      );
      res.json(resultat);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/gestionnaires — UC-05
gestionnairesRouter.post(
  '/gestionnaires',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const gestionnaire = await creerCompteGestionnaireDirect(
        req.body.identite,
        { id: req.auth!.sub, role: req.auth!.role },
        req.body.superviseurId
      );
      res.status(201).json(gestionnaire);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/gestionnaires/:id/reaffecter-portefeuille — UC-12
gestionnairesRouter.post(
  '/gestionnaires/:id/reaffecter-portefeuille',
  authentifier,
  autoriser('Administrateur'),
  async (req, res, next) => {
    try {
      const resultat = await reaffecterPortefeuille(req.params.id, req.body.gestionnaireCibleId, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(resultat);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/zones/signaler-saturation — UC-13 (déclenchable manuellement par un superviseur,
// en plus de la tâche planifiée hebdomadaire — cf. ordonnanceur)
gestionnairesRouter.post(
  '/zones/signaler-saturation',
  authentifier,
  autoriser('Administrateur', 'Superviseur', 'Systeme'),
  async (req, res, next) => {
    try {
      const alertes = await signalerZonesSaturees({ id: req.auth!.sub, role: req.auth!.role });
      res.json(alertes);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/zones/:id/scinder — UC-13 (scission manuelle, préventive, d'une zone par un
// Superviseur/Administrateur, sans attendre qu'elle dépasse son seuil de saturation)
gestionnairesRouter.post(
  '/zones/:id/scinder',
  authentifier,
  autoriser('Administrateur', 'Superviseur'),
  async (req, res, next) => {
    try {
      const nouvelleZone = await scinderZone(req.params.id, { id: req.auth!.sub, role: req.auth!.role });
      res.status(201).json(nouvelleZone);
    } catch (err) {
      next(err);
    }
  }
);

// GET /v1/gestionnaires/:id/indicateurs-mentorat — UC-23 (le gestionnaire ne peut consulter
// que ses propres indicateurs ; un Superviseur/Administrateur peut consulter n'importe lequel)
gestionnairesRouter.get(
  '/gestionnaires/:id/indicateurs-mentorat',
  authentifier,
  autoriser('Gestionnaire', 'Superviseur', 'Administrateur'),
  async (req, res, next) => {
    try {
      if (req.auth!.role === 'Gestionnaire' && req.auth!.sub !== req.params.id) {
        throw new ErreurMetier(403, 'ACCES_REFUSE', "Un gestionnaire ne peut consulter que ses propres indicateurs");
      }
      const indicateurs = await consulterIndicateursMentorat(req.params.id);
      res.json(indicateurs);
    } catch (err) {
      next(err);
    }
  }
);

// POST /v1/gestionnaires/:id/certifier — UC-24 (les indicateurs sont calculés côté serveur à
// partir des données réelles, cf. calculerIndicateursMentorat ; le corps de la requête n'est
// plus utilisé pour la décision)
gestionnairesRouter.post(
  '/gestionnaires/:id/certifier',
  authentifier,
  autoriser('Administrateur', 'Systeme'),
  async (req, res, next) => {
    try {
      const gestionnaire = await certifierGestionnaireStagiaire(req.params.id, {
        id: req.auth!.sub,
        role: req.auth!.role,
      });
      res.json(gestionnaire);
    } catch (err) {
      next(err);
    }
  }
);
