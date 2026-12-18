import { Queue, Worker } from 'bullmq';
import { prisma } from '../prisma';
import { envoyerNotification } from '../modules/notifications/notifications.service';
import { signalerZonesSaturees, certifierGestionnaireStagiaire } from '../modules/gestionnaires/gestionnaires.service';
import { reconcilierEncaissements } from '../modules/demandes/demandes.service';
import { ACTEUR_SYSTEME } from '../common/audit/audit.service';

const connexionRedis = { connection: { url: process.env.REDIS_URL || 'redis://localhost:6379' } };

const NOM_FILE = 'taches-abonnements';
export const fileTaches = new Queue(NOM_FILE, connexionRedis);

/** Planifie toutes les tâches récurrentes décrites au §3.8 du rapport. */
export async function demarrerOrdonnanceur() {
  await fileTaches.add('expiration-demandes', {}, { repeat: { every: 15 * 60 * 1000 } }); // 15 min
  await fileTaches.add('rappel-j3', {}, { repeat: { pattern: '0 8 * * *' } }); // quotidien 08h
  await fileTaches.add('bascule-grace', {}, { repeat: { pattern: '5 0 * * *' } });
  await fileTaches.add('expiration-definitive', {}, { repeat: { pattern: '10 0 * * *' } });
  await fileTaches.add('fin-essai', {}, { repeat: { pattern: '15 0 * * *' } });
  await fileTaches.add('reconciliation-quotidienne', {}, { repeat: { pattern: '0 23 * * *' } });
  await fileTaches.add('application-downgrade', {}, { repeat: { pattern: '0 0 * * *' } });
  await fileTaches.add('reprise-apres-pause', {}, { repeat: { pattern: '0 1 * * *' } });
  await fileTaches.add('saturation-zone', {}, { repeat: { pattern: '0 6 * * 1' } }); // hebdomadaire
  await fileTaches.add('echeance-mentorat', {}, { repeat: { pattern: '30 0 * * *' } });

  new Worker(NOM_FILE, async (job) => {
    switch (job.name) {
      case 'expiration-demandes':
        return expirerDemandesDepassees();
      case 'rappel-j3':
        return envoyerRappelsJ3();
      case 'bascule-grace':
        return basculerEnGrace();
      case 'expiration-definitive':
        return expirerDefinitivement();
      case 'fin-essai':
        return traiterFinPeriodeEssai();
      case 'reconciliation-quotidienne':
        return reconcilierTousLesGestionnaires();
      case 'application-downgrade':
        return appliquerDowngradesEchus();
      case 'reprise-apres-pause':
        return reprendreApresPause();
      case 'saturation-zone':
        return signalerZonesSaturees(ACTEUR_SYSTEME);
      case 'echeance-mentorat':
        return declencherEvaluationsMentorat();
      default:
        return;
    }
  }, connexionRedis);

  console.log('Ordonnanceur de tâches planifiées démarré (BullMQ).');
}

/** Statut « Expirée » pour toute demande dépassant 48h sans paiement (toutes les 15 min) */
async function expirerDemandesDepassees() {
  return prisma.demandeAbonnement.updateMany({
    where: { statut: 'EnAttentePaiement', dateExpirationDemande: { lt: new Date() } },
    data: { statut: 'Expiree' },
  });
}

/** Rappel de renouvellement 3 jours avant l'échéance (quotidien) */
async function envoyerRappelsJ3() {
  const dansTroisJours = new Date();
  dansTroisJours.setDate(dansTroisJours.getDate() + 3);
  const debut = new Date(dansTroisJours);
  debut.setHours(0, 0, 0, 0);
  const fin = new Date(dansTroisJours);
  fin.setHours(23, 59, 59, 999);

  const abonnements = await prisma.abonnement.findMany({
    where: { statut: 'Actif', dateExpiration: { gte: debut, lte: fin } },
  });

  for (const abonnement of abonnements) {
    await prisma.abonnement.update({ where: { id: abonnement.id }, data: { statut: 'RappelEnvoye' } });
    await envoyerNotification({ destinataireId: abonnement.beneficiaireId, typeEvenement: 'RappelJ3' });
  }
  return abonnements.length;
}

/**
 * Bug corrigé (UC-22) : applique réellement, à l'échéance, les rétrogradations planifiées
 * via downgraderAbonnement(). Doit s'exécuter avant basculerEnGrace() pour que les
 * abonnements concernés redémarrent une nouvelle période sur leur nouveau type au lieu de
 * basculer en grâce.
 */
async function appliquerDowngradesEchus() {
  const abonnementsEchus = await prisma.abonnement.findMany({
    where: {
      typeAbonnementIdPlanifie: { not: null },
      statut: { in: ['Actif', 'RappelEnvoye'] },
      dateExpiration: { lt: new Date() },
    },
    include: { typeAbonnementPlanifie: true },
  });

  for (const abonnement of abonnementsEchus) {
    const nouveauType = abonnement.typeAbonnementPlanifie;
    if (!nouveauType) continue;

    const dateDebut = new Date();
    const dateExpiration = new Date(dateDebut);
    if (nouveauType.duree === 'Mensuel') dateExpiration.setMonth(dateExpiration.getMonth() + 1);
    else if (nouveauType.duree === 'Trimestriel') dateExpiration.setMonth(dateExpiration.getMonth() + 3);
    else dateExpiration.setFullYear(dateExpiration.getFullYear() + 1);

    await prisma.abonnement.update({
      where: { id: abonnement.id },
      data: {
        typeAbonnementId: nouveauType.id,
        typeAbonnementIdPlanifie: null,
        dateDebut,
        dateExpiration,
        statut: 'Actif',
        formule: nouveauType.duree === 'Annuel' ? 'Annuelle' : 'Mensuelle',
      },
    });
    await envoyerNotification({ destinataireId: abonnement.beneficiaireId, typeEvenement: 'DowngradeApplique' });
  }
  return abonnementsEchus.length;
}

/** Statut « Grâce » pour les abonnements arrivés à expiration (quotidien) */
async function basculerEnGrace() {
  return prisma.abonnement.updateMany({
    where: { statut: { in: ['Actif', 'RappelEnvoye'] }, dateExpiration: { lt: new Date() } },
    data: { statut: 'Grace' },
  });
}

/** Statut « Expiré » après 48h de grâce sans paiement (quotidien) */
async function expirerDefinitivement() {
  const seuil = new Date();
  seuil.setHours(seuil.getHours() - 48);
  return prisma.abonnement.updateMany({
    where: { statut: 'Grace', dateExpiration: { lt: seuil } },
    data: { statut: 'Expire' },
  });
}

/** Bascule en attente de paiement à la fin de l'essai, tentative de prélèvement automatique (quotidien) */
async function traiterFinPeriodeEssai() {
  return prisma.abonnement.updateMany({
    where: { statut: 'Essai', dateExpiration: { lt: new Date() } },
    data: { statut: 'EnAttentePaiement' },
  });
}

/**
 * Bug corrigé : cette tâche ne réconciliait réellement rien (elle se contentait de
 * compter les gestionnaires). Elle appelle désormais reconcilierEncaissements() pour
 * chaque gestionnaire actif et notifie son superviseur en cas d'écart détecté.
 */
async function reconcilierTousLesGestionnaires() {
  const gestionnaires = await prisma.gestionnaire.findMany({ where: { statut: { not: 'Inactif' } } });
  const aujourdhui = new Date();

  for (const gestionnaire of gestionnaires) {
    const reconciliation = await reconcilierEncaissements(gestionnaire.id, aujourdhui, ACTEUR_SYSTEME);
    if (reconciliation.statutAlerte === 'EcartDetecte' && gestionnaire.superviseurId) {
      await envoyerNotification({
        destinataireId: gestionnaire.superviseurId,
        typeEvenement: 'EcartReconciliationDetecte',
      });
    }
  }
  return gestionnaires.length;
}

/** Réactivation et décalage de la date d'expiration à l'issue d'une pause */
async function reprendreApresPause() {
  const pausesEchues = await prisma.pauseAbonnement.findMany({
    where: { dateFinPrevue: { lt: new Date() } },
    include: { abonnement: true },
  });

  for (const pause of pausesEchues) {
    if (pause.abonnement.statut !== 'Pause') continue;
    const nouvelleExpiration = pause.abonnement.dateExpiration
      ? new Date(pause.abonnement.dateExpiration.getTime() + pause.dureeJours * 24 * 60 * 60 * 1000)
      : null;

    await prisma.abonnement.update({
      where: { id: pause.abonnementId },
      data: { statut: 'Actif', dateExpiration: nouvelleExpiration ?? undefined },
    });
    // Bug corrigé : cette notification envoyait le type 'FinEssai' au lieu de 'FinPause'.
    await envoyerNotification({ destinataireId: pause.abonnement.beneficiaireId, typeEvenement: 'FinPause' });
  }
  return pausesEchues.length;
}

/** Déclenchement de l'évaluation des indicateurs de mentorat à échéance (quotidien) */
/**
 * Correction (gap confirmé) — cette tâche se contentait auparavant de lister les stagiaires
 * en fin de période (`findMany`), sans aucune notification ni tentative de certification
 * automatique. Elle délègue désormais réellement l'évaluation (UC-24) à
 * `certifierGestionnaireStagiaire`, qui calcule les indicateurs à partir des données réelles,
 * certifie ou prolonge, et notifie le stagiaire et son mentor dans les deux cas.
 */
async function declencherEvaluationsMentorat() {
  const stagiairesEligibles = await prisma.gestionnaire.findMany({
    where: { statut: 'Stagiaire', dateFinMentorat: { lt: new Date() } },
  });

  const resultats = [];
  for (const stagiaire of stagiairesEligibles) {
    const resultat = await certifierGestionnaireStagiaire(stagiaire.id, ACTEUR_SYSTEME);
    // Trois issues possibles (rapport UC-23/24, p.16) : certifié (Actif), prolongé (reste
    // Stagiaire), ou clos sans certification (Inactif).
    const issue =
      resultat.statut === 'Actif' ? 'certifie' : resultat.statut === 'Stagiaire' ? 'prolonge' : 'clos';
    resultats.push({ gestionnaireId: stagiaire.id, issue });
  }
  return resultats;
}
