import { prisma } from '../../prisma';
import { ErreurMetier } from '../../common/middleware/errorHandler';
import { trouverMeilleurePromotion } from '../offres/offres.service';
import { envoyerNotification } from '../notifications/notifications.service';
import { crediterRecompenseParrainage, RECOMPENSE_PARRAINAGE_PAR_DEFAUT } from '../fidelite/fidelite.service';
import { ActeurAudit, enregistrerAudit } from '../../common/audit/audit.service';
import { ParamsPagination } from '../../common/utils/pagination';

const DELAI_EXPIRATION_DEMANDE_HEURES = 48;
const DELAI_GRACE_HEURES = 48;
const RAPPEL_J_MOINS = 3;

/**
 * UC-18 — Rattacher automatiquement une demande à un gestionnaire.
 * Si le bénéficiaire a déjà un gestionnaire rattaché, on le conserve (continuité du suivi).
 * Sinon, on choisit parmi les gestionnaires actifs de la même zone que le bénéficiaire (si la
 * zone est renseignée — Beneficiaire.zoneId, cf. UC-13) celui ayant la charge de travail la plus
 * faible (nombre de demandes en attente de paiement déjà rattachées) ; à défaut de gestionnaire
 * dans la zone, on retombe sur l'ensemble des gestionnaires actifs. Le choix est mémorisé sur le
 * bénéficiaire pour que les demandes suivantes restent rattachées au même gestionnaire.
 */
async function rattacherGestionnaireAuto(
  beneficiaire: { id: string; gestionnaireRattacheId: string | null; zoneId?: string | null } | null
) {
  if (beneficiaire?.gestionnaireRattacheId) {
    return prisma.gestionnaire.findUnique({ where: { id: beneficiaire.gestionnaireRattacheId } });
  }

  const zoneDuBeneficiaire = beneficiaire?.zoneId
    ? await prisma.zone.findUnique({ where: { id: beneficiaire.zoneId } })
    : null;

  const parZone = zoneDuBeneficiaire
    ? await prisma.gestionnaire.findMany({ where: { statut: 'Actif', region: zoneDuBeneficiaire.nom } })
    : [];
  const pool = parZone.length > 0 ? parZone : await prisma.gestionnaire.findMany({ where: { statut: 'Actif' } });
  if (pool.length === 0) return null;

  const charges = await Promise.all(
    pool.map(async (g) => ({
      gestionnaire: g,
      charge: await prisma.demandeAbonnement.count({
        where: { gestionnaireRattacheId: g.id, statut: 'EnAttentePaiement' },
      }),
    }))
  );
  charges.sort((a, b) => a.charge - b.charge);
  const choisi = charges[0].gestionnaire;

  if (beneficiaire) {
    await prisma.beneficiaire.update({ where: { id: beneficiaire.id }, data: { gestionnaireRattacheId: choisi.id } });
  }
  return choisi;
}

/** UC-14 — Souscrire une demande d'abonnement */
export async function souscrireDemande(dto: {
  beneficiaireId: string;
  typeAbonnementId: string;
}) {
  const type = await prisma.typeAbonnement.findUnique({
    where: { id: dto.typeAbonnementId },
    include: { historiquePrix: { orderBy: { dateDebutValidite: 'desc' }, take: 1 } },
  });
  if (!type || type.statut !== 'Actif') {
    throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement inexistant ou archivé");
  }

  const prixBase = Number(type.historiquePrix[0]?.montant ?? 0);
  const meilleurePromotion = await trouverMeilleurePromotion(prixBase);
  const montantFinal = Math.max(0, prixBase - (meilleurePromotion?.remise ?? 0));

  const dateExpirationDemande = new Date();
  dateExpirationDemande.setHours(dateExpirationDemande.getHours() + DELAI_EXPIRATION_DEMANDE_HEURES);

  // Correction (gap signalé) — aucune ligne Beneficiaire n'était jamais créée nulle part
  // (la création du profil est explicitement du ressort du module Authentification externe,
  // hors périmètre, cf. §2.2.1). Sans cette ligne, prisma.beneficiaire.findUnique() renvoyait
  // systématiquement null pour tout bénéficiaire réel, et zoneId/gestionnaireRattacheId/
  // palierFidelite ne pouvaient donc jamais être exploités. On s'assure ici, au premier point
  // d'interaction métier (UC-14), que la référence légère existe (upsert idempotent).
  const beneficiaire = await prisma.beneficiaire.upsert({
    where: { id: dto.beneficiaireId },
    update: {},
    create: { id: dto.beneficiaireId },
    include: { zone: true },
  });

  // UC-18 — Rattachement automatique à un gestionnaire, si le bénéficiaire n'en a pas déjà un
  const gestionnaireRattache = await rattacherGestionnaireAuto(beneficiaire ?? null);

  const demande = await prisma.demandeAbonnement.create({
    data: {
      beneficiaireId: dto.beneficiaireId,
      typeAbonnementId: dto.typeAbonnementId,
      promotionAppliqueeId: meilleurePromotion?.promotion.id,
      montantFinal,
      dateExpirationDemande,
      gestionnaireRattacheId: gestionnaireRattache?.id,
    },
  });

  return demande;
}

/** UC-15 — Payer un abonnement en ligne */
export async function payerEnLigne(demandeId: string, methode: string, cleIdempotence?: string) {
  const demande = await prisma.demandeAbonnement.findUnique({ where: { id: demandeId } });
  if (!demande) throw new ErreurMetier(404, 'DEMANDE_INTROUVABLE', 'Demande introuvable');
  if (demande.statut !== 'EnAttentePaiement') {
    throw new ErreurMetier(409, 'DEMANDE_NON_PAYABLE', 'Tentative de paiement sur une demande déjà expirée ou traitée');
  }

  // L'intégration bas niveau avec le prestataire est hors périmètre du module (cf. §2.2.1) ;
  // ce squelette simule une confirmation immédiate.
  const paiement = await prisma.paiement.create({
    data: {
      demandeId,
      mode: 'EnLigne',
      montant: demande.montantFinal,
      methode,
      statutConfirmation: 'Confirme',
      recuNumeriqueRef: cleIdempotence,
    },
  });

  await validerAbonnement(demandeId);
  await envoyerNotification({
    destinataireId: demande.beneficiaireId,
    typeEvenement: 'ConfirmationPaiement',
    canal: 'Push',
  });

  return paiement;
}

/** UC-16 — Encaisser un paiement hors-ligne (saisi par le gestionnaire sur le terrain) */
export async function encaisserHorsLigne(
  demandeId: string,
  dto: {
    montant: number;
    methode: string;
    gestionnaireEncaisseurId: string;
    geolocalisationLat: number;
    geolocalisationLng: number;
  }
) {
  const demande = await prisma.demandeAbonnement.findUnique({ where: { id: demandeId } });
  if (!demande) throw new ErreurMetier(404, 'DEMANDE_INTROUVABLE', 'Demande introuvable');
  if (demande.statut !== 'EnAttentePaiement') {
    throw new ErreurMetier(409, 'DEMANDE_NON_PAYABLE', 'La demande a déjà été traitée ou a expiré');
  }

  const recuNumeriqueRef = `RECU-${demandeId}-${Date.now()}`;

  const paiement = await prisma.paiement.create({
    data: {
      demandeId,
      mode: 'HorsLigne',
      montant: dto.montant,
      methode: dto.methode,
      gestionnaireEncaisseurId: dto.gestionnaireEncaisseurId,
      geolocalisationLat: dto.geolocalisationLat,
      geolocalisationLng: dto.geolocalisationLng,
      recuNumeriqueRef,
      statutConfirmation: 'EnAttente',
    },
  });

  return paiement;
}

/** UC-20 — Confirmer un encaissement hors-ligne et valider l'abonnement */
export async function confirmerEncaissementHorsLigne(paiementId: string, acteur: ActeurAudit) {
  const paiement = await prisma.paiement.update({
    where: { id: paiementId },
    data: { statutConfirmation: 'Confirme' },
  });

  await enregistrerAudit({
    acteur,
    action: 'ConfirmationEncaissementHorsLigne',
    cibleType: 'Paiement',
    cibleId: paiementId,
  });

  await validerAbonnement(paiement.demandeId);
  return paiement;
}

/** UC-17 — Réconcilier les encaissements hors-ligne (tâche quotidienne) */
export async function reconcilierEncaissements(gestionnaireId: string, date: Date, acteur: ActeurAudit) {
  const debutJournee = new Date(date);
  debutJournee.setHours(0, 0, 0, 0);
  const finJournee = new Date(date);
  finJournee.setHours(23, 59, 59, 999);

  const paiements = await prisma.paiement.findMany({
    where: {
      gestionnaireEncaisseurId: gestionnaireId,
      mode: 'HorsLigne',
      dateEncaissement: { gte: debutJournee, lte: finJournee },
    },
  });

  const montantDeclare = paiements.reduce((somme, p) => somme + Number(p.montant), 0);
  const montantValide = paiements
    .filter((p) => p.statutConfirmation === 'Confirme')
    .reduce((somme, p) => somme + Number(p.montant), 0);
  const ecart = montantDeclare - montantValide;

  const reconciliation = await prisma.reconciliation.create({
    data: {
      date: debutJournee,
      gestionnaireId,
      montantDeclare,
      montantValide,
      ecart,
      statutAlerte: ecart === 0 ? 'Ok' : 'EcartDetecte',
    },
  });

  // Reconciliation porte déjà sa propre date (champ `date`) ; le journal d'audit générique
  // y ajoute QUI a déclenché la réconciliation (un Superviseur, ou le Systeme via l'ordonnanceur).
  await enregistrerAudit({
    acteur,
    action: 'ReconciliationEncaissements',
    cibleType: 'Gestionnaire',
    cibleId: gestionnaireId,
    motif: `Écart=${ecart} (déclaré=${montantDeclare}, validé=${montantValide})`,
  });

  return reconciliation;
}

/** UC-18 — Rattacher automatiquement une demande (cf. souscrireDemande) */
/** UC-19 — Réaffecter manuellement une demande */
export async function reaffecterDemande(demandeId: string, nouveauGestionnaireId: string, acteur: ActeurAudit) {
  const demande = await prisma.demandeAbonnement.update({
    where: { id: demandeId },
    data: { gestionnaireRattacheId: nouveauGestionnaireId },
  });
  await envoyerNotification({ destinataireId: demande.beneficiaireId, typeEvenement: 'ChangementGestionnaire' });

  await enregistrerAudit({
    acteur,
    action: 'ReaffectationDemande',
    cibleType: 'DemandeAbonnement',
    cibleId: demandeId,
    motif: `Nouveau gestionnaire : ${nouveauGestionnaireId}`,
  });

  return demande;
}

/** UC-20 — Valider un abonnement (active l'abonnement après paiement confirmé) */
async function validerAbonnement(demandeId: string) {
  const demande = await prisma.demandeAbonnement.findUnique({ where: { id: demandeId } });
  if (!demande) throw new ErreurMetier(404, 'DEMANDE_INTROUVABLE', 'Demande introuvable');

  const type = await prisma.typeAbonnement.findUnique({ where: { id: demande.typeAbonnementId } });
  const dateDebut = new Date();
  const dateExpiration = new Date(dateDebut);
  if (type?.duree === 'Mensuel') dateExpiration.setMonth(dateExpiration.getMonth() + 1);
  else if (type?.duree === 'Trimestriel') dateExpiration.setMonth(dateExpiration.getMonth() + 3);
  else dateExpiration.setFullYear(dateExpiration.getFullYear() + 1);

  await prisma.demandeAbonnement.update({ where: { id: demandeId }, data: { statut: 'Validee' } });

  // Un bénéficiaire ne peut recevoir de récompense de parrainage que pour son tout premier
  // abonnement validé : on compte les abonnements existants AVANT de créer celui-ci.
  const nbAbonnementsExistants = await prisma.abonnement.count({
    where: { beneficiaireId: demande.beneficiaireId },
  });

  const abonnement = await prisma.abonnement.create({
    data: {
      beneficiaireId: demande.beneficiaireId,
      typeAbonnementId: demande.typeAbonnementId,
      dateDebut,
      dateExpiration,
      statut: 'Actif',
      formule: type?.duree === 'Annuel' ? 'Annuelle' : 'Mensuelle',
    },
  });

  // Bug corrigé : crediterRecompenseParrainage() existait mais n'était jamais appelée.
  // Elle est no-op si le bénéficiaire n'a pas été parrainé ou si la récompense a déjà
  // été créditée (cf. garde sur dateValidation côté fidelite.service.ts).
  if (nbAbonnementsExistants === 0) {
    await crediterRecompenseParrainage(demande.beneficiaireId, RECOMPENSE_PARRAINAGE_PAR_DEFAUT);
  }

  return abonnement;
}

/** UC-21 — Mettre à niveau un abonnement (upgrade), appliqué immédiatement avec calcul au prorata */
export async function upgraderAbonnement(abonnementId: string, nouveauTypeId: string) {
  const abonnement = await prisma.abonnement.findUnique({ where: { id: abonnementId } });
  if (!abonnement) throw new ErreurMetier(404, 'ABONNEMENT_INTROUVABLE', 'Abonnement introuvable');
  if (abonnement.statut !== 'Actif') {
    throw new ErreurMetier(409, 'ABONNEMENT_INACTIF', "L'abonnement n'est pas actif");
  }

  const nouveauType = await prisma.typeAbonnement.findUnique({
    where: { id: nouveauTypeId },
    include: { historiquePrix: { orderBy: { dateDebutValidite: 'desc' }, take: 1 } },
  });
  if (!nouveauType || nouveauType.statut !== 'Actif') {
    throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement cible inexistant ou archivé");
  }
  const ancienType = await prisma.typeAbonnement.findUnique({
    where: { id: abonnement.typeAbonnementId },
    include: { historiquePrix: { orderBy: { dateDebutValidite: 'desc' }, take: 1 } },
  });

  const prixAncien = Number(ancienType?.historiquePrix[0]?.montant ?? 0);
  const prixNouveau = Number(nouveauType.historiquePrix[0]?.montant ?? 0);

  // Calcul réel du solde de la période en cours au prorata : on proratise la différence
  // de prix sur la fraction de jours restants de la période en cours (bug corrigé : le
  // précédent code changeait le type sans aucun calcul, juste un commentaire).
  let montantAjustementProrata = 0;
  if (abonnement.dateDebut && abonnement.dateExpiration) {
    const dureeTotaleMs = abonnement.dateExpiration.getTime() - abonnement.dateDebut.getTime();
    const joursRestantsMs = Math.max(0, abonnement.dateExpiration.getTime() - Date.now());
    const fractionRestante = dureeTotaleMs > 0 ? joursRestantsMs / dureeTotaleMs : 0;
    montantAjustementProrata = Math.round((prixNouveau - prixAncien) * fractionRestante * 100) / 100;
  }

  const miseAJour = await prisma.abonnement.update({
    where: { id: abonnementId },
    data: { typeAbonnementId: nouveauTypeId },
  });

  // NB : le prélèvement effectif de ce montant auprès du prestataire de paiement est
  // hors périmètre du module (cf. §2.2.1) ; seul le calcul métier est de notre ressort.
  return { ...miseAJour, montantAjustementProrata };
}

/** UC-22 — Rétrograder un abonnement (downgrade), différé à l'échéance de la période en cours */
export async function downgraderAbonnement(abonnementId: string, nouveauTypeId: string) {
  const abonnement = await prisma.abonnement.findUnique({ where: { id: abonnementId } });
  if (!abonnement) throw new ErreurMetier(404, 'ABONNEMENT_INTROUVABLE', 'Abonnement introuvable');
  if (abonnement.statut !== 'Actif') {
    throw new ErreurMetier(409, 'ABONNEMENT_INACTIF', "L'abonnement doit être actif pour planifier une rétrogradation");
  }

  const nouveauType = await prisma.typeAbonnement.findUnique({ where: { id: nouveauTypeId } });
  if (!nouveauType || nouveauType.statut !== 'Actif') {
    throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement cible inexistant ou archivé");
  }

  // Bug corrigé : le changement est désormais réellement persisté. Il est planifié et
  // appliqué à l'échéance par l'ordonnanceur (cf. scheduler.ts), jamais immédiatement.
  await prisma.abonnement.update({
    where: { id: abonnementId },
    data: { typeAbonnementIdPlanifie: nouveauTypeId },
  });

  return {
    abonnementId,
    nouveauTypeId,
    statut: 'Changement planifié pour la prochaine échéance',
    dateEffective: abonnement.dateExpiration,
  };
}

/** PARTIE C — GET /v1/abonnements/mine : abonnements du bénéficiaire authentifié (paginé) */
export async function listerAbonnementsBeneficiaire(beneficiaireId: string, pagination: ParamsPagination) {
  const where = { beneficiaireId };
  const [donnees, total] = await Promise.all([
    prisma.abonnement.findMany({
      where,
      include: { typeAbonnement: true },
      orderBy: { dateDebut: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.abonnement.count({ where }),
  ]);
  return { donnees, total };
}

/** PARTIE C — GET /v1/demandes-abonnement/mine : demandes du bénéficiaire authentifié (paginé) */
export async function listerDemandesBeneficiaire(beneficiaireId: string, pagination: ParamsPagination) {
  const where = { beneficiaireId };
  const [donnees, total] = await Promise.all([
    prisma.demandeAbonnement.findMany({
      where,
      include: { typeAbonnement: true },
      orderBy: { dateCreation: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.demandeAbonnement.count({ where }),
  ]);
  return { donnees, total };
}
