import { Router } from 'express';
import { prisma } from '../prisma';
import { authentifier, autoriser } from '../common/middleware/auth';
import { lirePagination, envelopperCollection } from '../common/utils/pagination';

/** Read models dédiés aux tableaux de bord. Les mutations restent dans les services métier existants. */
export const backofficeRouter = Router();
backofficeRouter.use('/backoffice', authentifier, autoriser('Administrateur', 'Superviseur'));

function scopeGestionnaires(req: any) {
  return req.auth.role === 'Superviseur' ? { superviseurId: req.auth.sub } : {};
}

backofficeRouter.get('/backoffice/dashboard', async (req, res, next) => {
  try {
    const isAdmin = req.auth!.role === 'Administrateur';
    const team = scopeGestionnaires(req);
    const gestionnaires = await prisma.gestionnaire.findMany({ where: team, select: { id: true } });
    const ids = gestionnaires.map((g) => g.id);
    const demandeScope = isAdmin ? {} : { gestionnaireRattacheId: { in: ids } };
    const beneficiaireIds = isAdmin ? [] : (await prisma.beneficiaire.findMany({ where: { gestionnaireRattacheId: { in: ids } }, select: { id: true } })).map((x) => x.id);
    const abonnementScope = isAdmin ? { statut: 'Actif' as const } : { statut: 'Actif' as const, beneficiaireId: { in: beneficiaireIds } };
    const [nbGestionnaires, nbStagiaires, nbCandidatures, nbDemandes, nbAbonnementsActifs,
      nbPaiementsEnAttente, nbZones, nbSuperviseurs, nbOffres, demandesRecentes,
      candidaturesRecentes, paiementsRecents] = await Promise.all([
      prisma.gestionnaire.count({ where: team }),
      prisma.gestionnaire.count({ where: { ...team, statut: 'Stagiaire' } }),
      prisma.candidatureGestionnaire.count(isAdmin ? {} : { where: { affectations: { some: { gestionnaireTraitantId: { in: ids } } } } }),
      prisma.demandeAbonnement.count({ where: demandeScope }),
      prisma.abonnement.count({ where: abonnementScope }),
      prisma.paiement.count({ where: { statutConfirmation: 'EnAttente', ...(isAdmin ? {} : { gestionnaireEncaisseurId: { in: ids } }) } }),
      prisma.zone.count(),
      prisma.superviseur.count(),
      prisma.typeAbonnement.count({ where: { statut: 'Actif' } }),
      prisma.demandeAbonnement.findMany({ where: demandeScope, orderBy: { dateCreation: 'desc' }, take: 6, include: { typeAbonnement: true, paiements: true } }),
      prisma.candidatureGestionnaire.findMany({ where: isAdmin ? {} : { affectations: { some: { gestionnaireTraitantId: { in: ids } } } }, orderBy: { dateDepot: 'desc' }, take: 5, include: { notes: true, affectations: true } }),
      prisma.paiement.findMany({ where: { ...(isAdmin ? {} : { gestionnaireEncaisseurId: { in: ids } }) }, orderBy: { dateEncaissement: 'desc' }, take: 5 }),
    ]);
    res.json({ role: req.auth!.role, indicateurs: { nbGestionnaires, nbStagiaires, nbCandidatures, nbDemandes, nbAbonnementsActifs, nbPaiementsEnAttente, nbZones, nbSuperviseurs, nbOffres }, demandesRecentes, candidaturesRecentes, paiementsRecents });
  } catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/gestionnaires', async (req, res, next) => {
  try {
    const p = lirePagination(req);
    const where = scopeGestionnaires(req);
    const [donnees, total] = await Promise.all([
      prisma.gestionnaire.findMany({ where, skip: p.skip, take: p.taille, orderBy: { dateCreation: 'desc' }, include: { superviseur: true, mentor: true, filleuls: true } }),
      prisma.gestionnaire.count({ where }),
    ]);
    res.json(envelopperCollection(donnees, total, p));
  } catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/superviseurs', autoriser('Administrateur'), async (_req, res, next) => {
  try { res.json(await prisma.superviseur.findMany({ orderBy: { identite: 'asc' }, include: { gestionnaires: true } })); }
  catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/candidatures', async (req, res, next) => {
  try {
    const p = lirePagination(req);
    const ids = req.auth!.role === 'Superviseur' ? (await prisma.gestionnaire.findMany({ where: scopeGestionnaires(req), select: { id: true } })).map(x => x.id) : [];
    const where = req.auth!.role === 'Superviseur' ? { affectations: { some: { gestionnaireTraitantId: { in: ids } } } } : {};
    const [donnees, total] = await Promise.all([
      prisma.candidatureGestionnaire.findMany({ where, skip: p.skip, take: p.taille, orderBy: { dateDepot: 'desc' }, include: { notes: true, affectations: true } }),
      prisma.candidatureGestionnaire.count({ where }),
    ]);
    res.json(envelopperCollection(donnees, total, p));
  } catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/demandes', async (req, res, next) => {
  try {
    const p = lirePagination(req);
    let where: any = {};
    if (req.auth!.role === 'Superviseur') {
      const ids = (await prisma.gestionnaire.findMany({ where: scopeGestionnaires(req), select: { id: true } })).map(x => x.id);
      where = { gestionnaireRattacheId: { in: ids } };
    }
    const [donnees, total] = await Promise.all([
      prisma.demandeAbonnement.findMany({ where, skip: p.skip, take: p.taille, orderBy: { dateCreation: 'desc' }, include: { typeAbonnement: true, paiements: true } }),
      prisma.demandeAbonnement.count({ where }),
    ]);
    res.json(envelopperCollection(donnees, total, p));
  } catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/promotions', autoriser('Administrateur'), async (_req, res, next) => {
  try { res.json(await prisma.promotion.findMany({ orderBy: { dateDebut: 'desc' } })); }
  catch (e) { next(e); }
});


backofficeRouter.get('/backoffice/affectations-exceptionnelles', async (req, res, next) => {
  try {
    const p = lirePagination(req);
    let where: any = { statut: 'Exceptionnelle' };
    if (req.auth!.role === 'Superviseur') {
      const ids = (await prisma.gestionnaire.findMany({ where: scopeGestionnaires(req), select: { id: true } })).map(x => x.id);
      where = { ...where, gestionnaireTraitantId: { in: ids } };
    }
    const [donnees, total] = await Promise.all([
      prisma.affectationCandidature.findMany({ where, skip: p.skip, take: p.taille, orderBy: { dateAffectation: 'desc' }, include: { candidature: true } }),
      prisma.affectationCandidature.count({ where }),
    ]);
    res.json(envelopperCollection(donnees, total, p));
  } catch (e) { next(e); }
});

backofficeRouter.post('/backoffice/superviseurs', autoriser('Administrateur'), async (req, res, next) => {
  try {
    if (!req.body?.identite || typeof req.body.identite !== 'string') return res.status(400).json({ code: 'IDENTITE_REQUISE', message: 'Identité du superviseur requise' });
    const superviseur = await prisma.superviseur.create({ data: { identite: req.body.identite, statut: 'Actif' } });
    res.status(201).json(superviseur);
  } catch (e) { next(e); }
});

backofficeRouter.get('/backoffice/zones', async (_req, res, next) => {
  try { res.json(await prisma.zone.findMany({ orderBy: { nom: 'asc' }, include: { beneficiaires: true } })); }
  catch (e) { next(e); }
});
