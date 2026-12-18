import { prisma } from '../../prisma';
import { ErreurMetier } from '../../common/middleware/errorHandler';
import { envoyerNotification } from '../notifications/notifications.service';

const DUREE_MIN_PAUSE_JOURS = 7;
const DUREE_MAX_PAUSE_JOURS = 30;
const LIMITE_PAUSES_PAR_AN = 2;

/** Récompense de parrainage par défaut (en points de fidélité), paramétrable via l'environnement. */
export const RECOMPENSE_PARRAINAGE_PAR_DEFAUT = Number(process.env.RECOMPENSE_PARRAINAGE_POINTS ?? 20);

/** UC-25 — Activer une période d'essai gratuite */
export async function activerEssaiGratuit(beneficiaireId: string, typeAbonnementId: string) {
  const type = await prisma.typeAbonnement.findUnique({ where: { id: typeAbonnementId } });
  if (!type || !type.essaiGratuitJours) {
    throw new ErreurMetier(400, 'ESSAI_INDISPONIBLE', "Ce type d'abonnement ne propose pas d'essai gratuit");
  }

  const dateDebut = new Date();
  const dateExpiration = new Date(dateDebut);
  dateExpiration.setDate(dateExpiration.getDate() + type.essaiGratuitJours);

  return prisma.abonnement.create({
    data: {
      beneficiaireId,
      typeAbonnementId,
      dateDebut,
      dateExpiration,
      statut: 'Essai',
      formule: 'Mensuelle',
    },
  });
}

/** UC-26 — Souscrire un engagement annuel */
export async function souscrireEngagementAnnuel(abonnementId: string) {
  const abonnement = await prisma.abonnement.findUnique({ where: { id: abonnementId } });
  if (!abonnement) throw new ErreurMetier(404, 'ABONNEMENT_INTROUVABLE', 'Abonnement introuvable');

  return prisma.abonnement.update({
    where: { id: abonnementId },
    data: { formule: 'Annuelle', engagement: true },
  });
}

/** UC-27 — Convertir des points de fidélité */
export async function convertirPointsFidelite(beneficiaireId: string, pointsAConvertir: number) {
  const points = await prisma.pointsFidelite.findUnique({ where: { beneficiaireId } });
  if (!points || points.solde < pointsAConvertir) {
    throw new ErreurMetier(400, 'SOLDE_INSUFFISANT', 'Solde de points de fidélité insuffisant');
  }

  return prisma.pointsFidelite.update({
    where: { beneficiaireId },
    data: { solde: { decrement: pointsAConvertir } },
  });
}

function genererCodeParrainage(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
}

/** UC-28 — Parrainer un nouveau bénéficiaire (génération du code) */
export async function genererCodeParrainagePourBeneficiaire(beneficiaireId: string) {
  const existant = await prisma.codeParrainage.findUnique({ where: { beneficiaireId } });
  if (existant) return existant;

  return prisma.codeParrainage.create({
    data: { code: genererCodeParrainage(), beneficiaireId },
  });
}

/** UC-29 — Souscrire via un code de parrainage */
export async function souscrireAvecCodeParrainage(code: string, filleulId: string) {
  const codeParrainage = await prisma.codeParrainage.findUnique({ where: { code } });
  if (!codeParrainage) {
    throw new ErreurMetier(422, 'CODE_INVALIDE', 'Code de parrainage invalide ou inexistant');
  }
  if (codeParrainage.beneficiaireId === filleulId) {
    throw new ErreurMetier(422, 'AUTO_PARRAINAGE_INTERDIT', 'Un bénéficiaire ne peut pas se parrainer lui-même');
  }

  const dejaUtilise = await prisma.parrainage.findUnique({ where: { filleulId } });
  if (dejaUtilise) {
    throw new ErreurMetier(422, 'CODE_DEJA_UTILISE', 'Ce bénéficiaire a déjà utilisé un code de parrainage');
  }

  return prisma.parrainage.create({
    data: { codeId: codeParrainage.code, filleulId },
  });
}

/** Appelé à la validation du premier paiement du filleul : crédite la récompense au parrain */
export async function crediterRecompenseParrainage(filleulId: string, recompense: number) {
  const parrainage = await prisma.parrainage.findUnique({
    where: { filleulId },
    include: { code: true },
  });
  if (!parrainage || parrainage.dateValidation) return null;

  await prisma.parrainage.update({
    where: { filleulId },
    data: { dateValidation: new Date(), recompense },
  });

  await prisma.pointsFidelite.upsert({
    where: { beneficiaireId: parrainage.code.beneficiaireId },
    create: { beneficiaireId: parrainage.code.beneficiaireId, solde: recompense },
    update: { solde: { increment: recompense } },
  });

  await envoyerNotification({
    destinataireId: parrainage.code.beneficiaireId,
    typeEvenement: 'RecompenseParrainage',
  });

  return parrainage;
}

/** PARTIE C — GET /v1/fidelite/mon-solde : points de fidélité + code de parrainage */
export async function consulterSoldeFidelite(beneficiaireId: string) {
  const [points, codeParrainage] = await Promise.all([
    prisma.pointsFidelite.findUnique({ where: { beneficiaireId } }),
    prisma.codeParrainage.findUnique({ where: { beneficiaireId } }),
  ]);
  return {
    solde: points?.solde ?? 0,
    palierActuel: points?.palierActuel ?? 'Standard',
    codeParrainage: codeParrainage?.code ?? null,
  };
}

/** UC-30 — Mettre en pause un abonnement */
export async function mettreEnPause(abonnementId: string, dureeJours: number) {
  if (dureeJours < DUREE_MIN_PAUSE_JOURS || dureeJours > DUREE_MAX_PAUSE_JOURS) {
    throw new ErreurMetier(400, 'DUREE_INVALIDE', `La durée de pause doit être comprise entre ${DUREE_MIN_PAUSE_JOURS} et ${DUREE_MAX_PAUSE_JOURS} jours`);
  }

  const abonnement = await prisma.abonnement.findUnique({ where: { id: abonnementId } });
  if (!abonnement || abonnement.statut !== 'Actif') {
    throw new ErreurMetier(409, 'ABONNEMENT_INACTIF', "L'abonnement doit être actif pour être mis en pause");
  }

  const debutAnnee = new Date();
  debutAnnee.setMonth(0, 1);
  debutAnnee.setHours(0, 0, 0, 0);

  const pausesCetteAnnee = await prisma.pauseAbonnement.count({
    where: { abonnementId, dateDebut: { gte: debutAnnee } },
  });
  if (pausesCetteAnnee >= LIMITE_PAUSES_PAR_AN) {
    throw new ErreurMetier(400, 'LIMITE_PAUSES_ATTEINTE', 'Pause déjà utilisée deux fois cette année');
  }

  const dateDebut = new Date();
  const dateFinPrevue = new Date(dateDebut);
  dateFinPrevue.setDate(dateFinPrevue.getDate() + dureeJours);

  await prisma.abonnement.update({ where: { id: abonnementId }, data: { statut: 'Pause' } });

  return prisma.pauseAbonnement.create({
    data: { abonnementId, dateDebut, dureeJours, dateFinPrevue },
  });
}

/** UC-31 — Souscrire un abonnement groupé */
export async function souscrireAbonnementGroupe(dto: {
  payeurPrincipalId: string;
  typeAbonnementId: string;
  nbPlaces: number;
}) {
  if (dto.nbPlaces < 1) {
    throw new ErreurMetier(400, 'NB_PLACES_INVALIDE', 'Le nombre de places doit être supérieur à 0');
  }
  return prisma.abonnementGroupe.create({ data: dto });
}

/** Consulter un abonnement groupé (payeur, places, membres) — nécessaire à l'écran mobile UC-31 */
export async function consulterAbonnementGroupe(id: string) {
  const groupe = await prisma.abonnementGroupe.findUnique({
    where: { id },
    include: { membres: true, typeAbonnement: true },
  });
  if (!groupe) throw new ErreurMetier(404, 'GROUPE_INTROUVABLE', 'Abonnement groupé introuvable');
  return groupe;
}

/** Ajouter un bénéficiaire secondaire à un abonnement groupé existant */
export async function ajouterMembreGroupe(abonnementGroupeId: string, beneficiaireSecondaireId: string) {
  const groupe = await prisma.abonnementGroupe.findUnique({
    where: { id: abonnementGroupeId },
    include: { membres: true },
  });
  if (!groupe) throw new ErreurMetier(404, 'GROUPE_INTROUVABLE', 'Abonnement groupé introuvable');
  if (groupe.membres.length >= groupe.nbPlaces) {
    throw new ErreurMetier(409, 'GROUPE_COMPLET', "Le nombre de places disponibles est atteint");
  }

  return prisma.membreGroupe.create({
    data: { abonnementGroupeId, beneficiaireSecondaireId },
  });
}
