import { prisma } from '../../prisma';
import { ErreurMetier } from '../../common/middleware/errorHandler';
import { envoyerNotification } from '../notifications/notifications.service';
import { ActeurAudit, enregistrerAudit } from '../../common/audit/audit.service';
import { ParamsPagination } from '../../common/utils/pagination';

/** Récompense forfaitaire créditée au mentor à la certification de son stagiaire (UC-24,
 * rapport p.16). Paramétrable par l'administrateur, valeur par défaut ici — même logique que
 * `RECOMPENSE_PARRAINAGE_PAR_DEFAUT` (fidelite.service.ts). */
const RECOMPENSE_MENTORAT_PAR_DEFAUT = 50;

/** Barème fixe des 8 critères pondérés de notation (cf. §3.3.3 des SFG, référencé par UC-08) */
const CRITERES_PONDERES: Record<string, number> = {
  identite: 10,
  anciennete: 10,
  regulariteDePaiement: 15,
  motivation: 15,
  experience: 15,
  parrainages: 10,
  disponibilite: 15,
  zone: 10,
};

export interface DeposerCandidatureDTO {
  beneficiaireId: string;
  voieAcces: 'Directe' | 'Spontanee' | 'Cooptation';
  gestionnaireCooptantId?: string;
  regionCandidat: string;
  notesCriteres: Record<string, number>; // note brute par critère, 0-10 ou 0-15
}

/** UC-06 / UC-07 — Déposer une candidature spontanée / Coopter un candidat */
export async function deposerCandidature(dto: DeposerCandidatureDTO) {
  if (dto.voieAcces === 'Cooptation' && !dto.gestionnaireCooptantId) {
    throw new ErreurMetier(
      400,
      'COOPTANT_REQUIS',
      'gestionnaireCooptantId est requis pour une cooptation'
    );
  }

  const candidature = await prisma.candidatureGestionnaire.create({
    data: {
      beneficiaireId: dto.beneficiaireId,
      voieAcces: dto.voieAcces,
      gestionnaireCooptantId: dto.gestionnaireCooptantId,
      regionCandidat: dto.regionCandidat,
      statut: 'EnPrefiltrage',
    },
  });

  // Déclenche immédiatement le préfiltrage automatique (UC-08)
  return prefiltrerEtNoterCandidature(candidature.id, dto.notesCriteres);
}

/**
 * UC-08 — Préfiltrer et noter automatiquement une candidature (score sur 100 points).
 *
 * Correction (gap confirmé contre le rapport, dictionnaire de données §3.3.3,
 * `NoteCandidature`) — `noteBrute` est documentée comme déjà exprimée sur l'échelle du
 * critère (« 0 – 10 ou 0 – 15 selon le critère », c'est-à-dire bornée par `poids`), exactement
 * ce qu'envoient les curseurs des écrans mobiles `devenir_gestionnaire_screen.dart` (UC-06) et
 * `coopter_candidat_screen.dart` (UC-07) : `min: 0, max: poidsMax`. `noteFinale` doit donc
 * valoir `noteBrute` telle quelle (bornée pour sécurité), pas `noteBrute * poids / 100` comme
 * c'était calculé auparavant — cette ancienne formule traitait `noteBrute` comme un
 * pourcentage (0-100), ce qui n'est pas son échelle réelle. Conséquence concrète du bug : même
 * en mettant tous les curseurs au maximum (ce que le barème définit comme la note parfaite),
 * le score global plafonnait à 13/100 au lieu de 100/100 (somme des poids), d'où un dossier
 * systématiquement « Bloquée » (score insuffisant) quelle que soit la qualité réelle du
 * candidat, côté Bénéficiaire comme côté Gestionnaire.
 */
export async function prefiltrerEtNoterCandidature(
  candidatureId: string,
  notesBrutes: Record<string, number>
) {
  let scoreGlobal = 0;
  const notes = Object.entries(CRITERES_PONDERES).map(([critere, poids]) => {
    const noteBruteRecue = notesBrutes[critere] ?? 0;
    // Borne défensive : noteBrute ne doit jamais dépasser le poids du critère ni être négative.
    const noteBrute = Math.min(Math.max(noteBruteRecue, 0), poids);
    const noteFinale = noteBrute;
    scoreGlobal += noteFinale;
    return { critere, noteBrute, poids, noteFinale };
  });

  const statut = scoreGlobal >= 60 ? 'Recevable' : 'Bloquee';

  const candidature = await prisma.candidatureGestionnaire.update({
    where: { id: candidatureId },
    data: {
      scoreGlobal: Math.round(scoreGlobal),
      statut,
      notes: { create: notes },
    },
    include: { notes: true },
  });

  if (statut === 'Recevable') {
    await aiguillerCandidature(candidatureId, candidature.regionCandidat);
  }

  return candidature;
}

/**
 * UC-09 — Aiguiller automatiquement une candidature vers un gestionnaire traitant.
 * Ordre de sélection conforme à la description du rapport (§2.6) : le système recherche un
 * gestionnaire ACTIF (donc certifié, par opposition à Stagiaire), SANS CONFLIT D'INTÉRÊTS
 * (on exclut le gestionnaire cooptant, le cas échéant) et situé dans une RÉGION DIFFÉRENTE de
 * celle du candidat ; parmi les éligibles, celui ayant la CHARGE DE TRAVAIL la plus faible
 * (nombre de dossiers actuellement affectés) est retenu.
 */
export async function aiguillerCandidature(candidatureId: string, regionCandidat: string) {
  const candidature = await prisma.candidatureGestionnaire.findUnique({ where: { id: candidatureId } });

  const eligibles = await prisma.gestionnaire.findMany({
    where: {
      statut: 'Actif',
      NOT: [
        { region: regionCandidat },
        ...(candidature?.gestionnaireCooptantId ? [{ id: candidature.gestionnaireCooptantId }] : []),
      ],
    },
  });

  let gestionnaireEligible: { id: string } | undefined;
  if (eligibles.length > 0) {
    const charges = await Promise.all(
      eligibles.map(async (g) => ({
        gestionnaire: g,
        charge: await prisma.affectationCandidature.count({
          where: { gestionnaireTraitantId: g.id, statut: 'Affectee' },
        }),
      }))
    );
    charges.sort((a, b) => a.charge - b.charge);
    gestionnaireEligible = charges[0].gestionnaire;
  }

  const statut = gestionnaireEligible ? 'Affectee' : 'EnAttente';

  return prisma.affectationCandidature.create({
    data: {
      candidatureId,
      gestionnaireTraitantId: gestionnaireEligible?.id,
      motif: gestionnaireEligible
        ? `Aiguillage automatique hors région ${regionCandidat}, charge de travail la plus faible`
        : 'Aucun gestionnaire éligible disponible (région, conflit d\'intérêts ou charge)',
      statut,
    },
  });
}

/** UC-10 — Traiter une candidature (avis motivé du gestionnaire traitant) */
export async function enregistrerAvisCandidature(
  candidatureId: string,
  avis: 'Favorable' | 'Defavorable',
  acteur: ActeurAudit
) {
  const candidature = await prisma.candidatureGestionnaire.update({
    where: { id: candidatureId },
    data: { statut: avis === 'Favorable' ? 'Acceptee' : 'Refusee' },
  });

  await enregistrerAudit({
    acteur,
    action: 'AvisCandidature',
    cibleType: 'CandidatureGestionnaire',
    cibleId: candidatureId,
    motif: avis,
  });

  return candidature;
}

/** UC-11 — Valider un compte gestionnaire stagiaire */
export async function validerCandidature(
  candidatureId: string,
  decision: 'Acceptee' | 'Refusee' | 'Ajournee',
  acteur: ActeurAudit,
  mentorId?: string,
  dureeMentoratJours = 30
) {
  const candidature = await prisma.candidatureGestionnaire.update({
    where: { id: candidatureId },
    data: { statut: decision },
  });

  await enregistrerAudit({
    acteur,
    action: 'DecisionCandidature',
    cibleType: 'CandidatureGestionnaire',
    cibleId: candidatureId,
    motif: decision,
  });

  if (decision === 'Acceptee') {
    const dateFinMentorat = new Date();
    dateFinMentorat.setDate(dateFinMentorat.getDate() + dureeMentoratJours);

    const gestionnaire = await prisma.gestionnaire.create({
      data: {
        identite: `Candidat-${candidature.beneficiaireId}`,
        statut: 'Stagiaire',
        mentorId,
        dateFinMentorat,
      },
    });

    await enregistrerAudit({
      acteur,
      action: 'CreationGestionnaireStagiaire',
      cibleType: 'Gestionnaire',
      cibleId: gestionnaire.id,
      motif: `Issue de la candidature ${candidatureId}`,
    });

    return gestionnaire;
  }
  return candidature;
}

/** UC-05 — Créer un compte gestionnaire directement (sans passer par une candidature) */
export async function creerCompteGestionnaireDirect(
  identite: string,
  acteur: ActeurAudit,
  superviseurId?: string
) {
  const gestionnaire = await prisma.gestionnaire.create({
    data: { identite, statut: 'Actif', superviseurId },
  });

  await enregistrerAudit({
    acteur,
    action: 'CreationGestionnaireDirect',
    cibleType: 'Gestionnaire',
    cibleId: gestionnaire.id,
  });

  return gestionnaire;
}

/**
 * UC-12 — Réaffecter le portefeuille d'un gestionnaire.
 * Déplace réellement tout le portefeuille (bénéficiaires rattachés + demandes en attente de
 * paiement rattachées) du gestionnaire source vers le gestionnaire cible, dans une transaction,
 * et notifie chaque bénéficiaire concerné du changement de gestionnaire (ChangementGestionnaire).
 */
export async function reaffecterPortefeuille(
  gestionnaireSourceId: string,
  gestionnaireCibleId: string,
  acteur: ActeurAudit
) {
  if (gestionnaireSourceId === gestionnaireCibleId) {
    throw new ErreurMetier(400, 'REAFFECTATION_INVALIDE', 'Le gestionnaire cible doit être différent du gestionnaire source');
  }

  const [source, cible] = await Promise.all([
    prisma.gestionnaire.findUnique({ where: { id: gestionnaireSourceId } }),
    prisma.gestionnaire.findUnique({ where: { id: gestionnaireCibleId } }),
  ]);
  if (!source) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire source introuvable');
  if (!cible) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire cible introuvable');
  if (cible.statut !== 'Actif') {
    throw new ErreurMetier(409, 'GESTIONNAIRE_INELIGIBLE', 'Le gestionnaire cible doit être actif');
  }

  const beneficiairesDeplaces = await prisma.beneficiaire.findMany({
    where: { gestionnaireRattacheId: gestionnaireSourceId },
  });

  const [nbBeneficiaires, demandesMaj] = await prisma.$transaction([
    prisma.beneficiaire.updateMany({
      where: { gestionnaireRattacheId: gestionnaireSourceId },
      data: { gestionnaireRattacheId: gestionnaireCibleId },
    }),
    prisma.demandeAbonnement.updateMany({
      where: { gestionnaireRattacheId: gestionnaireSourceId, statut: 'EnAttentePaiement' },
      data: { gestionnaireRattacheId: gestionnaireCibleId },
    }),
  ]);

  // Toute candidature encore affectée au gestionnaire source (dossier en cours de traitement)
  // suit le même mouvement, tracée comme affectation exceptionnelle.
  const affectationsReaffectees = await prisma.affectationCandidature.findMany({
    where: { gestionnaireTraitantId: gestionnaireSourceId, statut: 'Affectee' },
  });
  for (const affectation of affectationsReaffectees) {
    await prisma.affectationCandidature.create({
      data: {
        candidatureId: affectation.candidatureId,
        gestionnaireTraitantId: gestionnaireCibleId,
        motif: `Réaffectation du portefeuille de ${gestionnaireSourceId} vers ${gestionnaireCibleId}`,
        statut: 'Exceptionnelle',
      },
    });
  }

  for (const beneficiaire of beneficiairesDeplaces) {
    await envoyerNotification({ destinataireId: beneficiaire.id, typeEvenement: 'ChangementGestionnaire' });
  }

  await enregistrerAudit({
    acteur,
    action: 'ReaffectationPortefeuille',
    cibleType: 'Gestionnaire',
    cibleId: gestionnaireSourceId,
    motif: `Portefeuille transféré vers ${gestionnaireCibleId} (${nbBeneficiaires.count} bénéficiaire(s), ${demandesMaj.count} demande(s))`,
  });

  return {
    gestionnaireSourceId,
    gestionnaireCibleId,
    nbBeneficiairesDeplaces: nbBeneficiaires.count,
    nbDemandesDeplacees: demandesMaj.count,
    nbCandidaturesReaffectees: affectationsReaffectees.length,
    statut: 'Réaffecté',
  };
}

/**
 * Correction (gap signalé) — UC-13 ne peut détecter aucune saturation tant qu'aucune Zone
 * n'existe et qu'aucun Bénéficiaire/Gestionnaire n'y est rattaché. Ces quatre fonctions
 * exposent la gestion de ce référentiel, absente jusqu'ici : création d'une zone, listing,
 * rattachement d'un bénéficiaire à une zone (Beneficiaire.zoneId) et affectation de la région
 * opérationnelle d'un gestionnaire (Gestionnaire.region), comparée à
 * CandidatureGestionnaire.regionCandidat par l'aiguillage (UC-09) et à Zone.nom par le
 * rattachement automatique (UC-18). Aucune migration de schéma n'est nécessaire : ces colonnes
 * existaient déjà, seule l'API pour les renseigner manquait.
 */

/** Créer une zone géographique ou un secteur (référentiel utilisé par UC-09, UC-13, UC-18) */
export async function creerZone(
  dto: { nom: string; type: 'Geographique' | 'Secteur'; seuilSaturation: number },
  acteur: ActeurAudit
) {
  if (dto.seuilSaturation < 1) {
    throw new ErreurMetier(400, 'SEUIL_INVALIDE', 'Le seuil de saturation doit être supérieur à 0');
  }
  const zone = await prisma.zone.create({ data: dto });

  await enregistrerAudit({
    acteur,
    action: 'CreationZone',
    cibleType: 'Zone',
    cibleId: zone.id,
  });

  return zone;
}

/** Lister les zones existantes, avec le nombre de bénéficiaires actuellement rattachés */
export async function listerZones(pagination: ParamsPagination) {
  const [zones, total] = await Promise.all([
    prisma.zone.findMany({ skip: pagination.skip, take: pagination.taille, orderBy: { nom: 'asc' } }),
    prisma.zone.count(),
  ]);
  const donnees = await Promise.all(
    zones.map(async (zone) => ({
      ...zone,
      nbBeneficiaires: await prisma.beneficiaire.count({ where: { zoneId: zone.id } }),
    }))
  );
  return { donnees, total };
}

/** Rattacher un bénéficiaire à une zone (Beneficiaire.zoneId), utilisé par UC-13 et UC-18 */
export async function affecterZoneBeneficiaire(beneficiaireId: string, zoneId: string, acteur: ActeurAudit) {
  const zone = await prisma.zone.findUnique({ where: { id: zoneId } });
  if (!zone) throw new ErreurMetier(404, 'ZONE_INTROUVABLE', 'Zone introuvable');

  const beneficiaire = await prisma.beneficiaire.upsert({
    where: { id: beneficiaireId },
    update: { zoneId },
    create: { id: beneficiaireId, zoneId },
  });

  await enregistrerAudit({
    acteur,
    action: 'AffectationZoneBeneficiaire',
    cibleType: 'Beneficiaire',
    cibleId: beneficiaireId,
    motif: `Zone : ${zone.nom}`,
  });

  return beneficiaire;
}

/**
 * Définir la région opérationnelle d'un gestionnaire (Gestionnaire.region), comparée au nom
 * de zone du bénéficiaire par le rattachement automatique (UC-18) et à la région du candidat
 * par l'aiguillage (UC-09). Par convention, cette valeur doit correspondre au `nom` d'une Zone
 * pour que ces deux mécanismes fonctionnent (aucune contrainte FK, pour rester cohérent avec
 * le schéma existant qui ne modélise pas cette relation comme une clé étrangère).
 */
export async function definirRegionGestionnaire(gestionnaireId: string, region: string, acteur: ActeurAudit) {
  const gestionnaire = await prisma.gestionnaire.findUnique({ where: { id: gestionnaireId } });
  if (!gestionnaire) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire introuvable');

  const miseAJour = await prisma.gestionnaire.update({ where: { id: gestionnaireId }, data: { region } });

  await enregistrerAudit({
    acteur,
    action: 'AffectationRegionGestionnaire',
    cibleType: 'Gestionnaire',
    cibleId: gestionnaireId,
    motif: `Région : ${region}`,
  });

  return miseAJour;
}

/**
 * UC-13 — Signaler et scinder une zone saturée (tâche hebdomadaire, cf. ordonnanceur).
 * Compte réellement, pour chaque zone, le nombre de bénéficiaires qui y sont rattachés
 * (Beneficiaire.zoneId) et compare ce total au seuil paramétré (Zone.seuilSaturation).
 * Toute zone dépassant son seuil est signalée au(x) superviseur(s) actif(s).
 */
export async function signalerZonesSaturees(acteur: ActeurAudit) {
  const zones = await prisma.zone.findMany();
  const superviseursActifs = await prisma.superviseur.findMany({ where: { statut: 'Actif' } });

  const alertes = [];
  for (const zone of zones) {
    const nbBeneficiaires = await prisma.beneficiaire.count({ where: { zoneId: zone.id } });
    const saturee = nbBeneficiaires > zone.seuilSaturation;

    let zoneCreee: { id: string; nom: string } | null = null;

    if (saturee) {
      for (const superviseur of superviseursActifs) {
        await envoyerNotification({ destinataireId: superviseur.id, typeEvenement: 'ZoneSatureeSignalee' });
      }
      // Une entrée par zone effectivement signalée : la cible (Zone) et le motif (comptage vs
      // seuil) permettent de retrouver, pour chaque zone, qui/quand/pourquoi elle a été signalée.
      await enregistrerAudit({
        acteur,
        action: 'SignalementZoneSaturee',
        cibleType: 'Zone',
        cibleId: zone.id,
        motif: `${nbBeneficiaires} bénéficiaire(s) pour un seuil de ${zone.seuilSaturation}`,
      });

      // Correction (gap confirmé) — jusqu'ici, seul le « signaler » de l'UC-13 était
      // implémenté : la saturation était bien détectée et notifiée, mais la zone n'était
      // jamais effectivement scindée (« le système... scinde la zone » au dictionnaire de
      // cas d'usage). On crée désormais une seconde zone et on y répartit la moitié des
      // bénéficiaires de la zone saturée.
      const nouvelleZone = await scinderZone(zone.id, acteur);
      zoneCreee = { id: nouvelleZone.id, nom: nouvelleZone.nom };

      for (const superviseur of superviseursActifs) {
        await envoyerNotification({ destinataireId: superviseur.id, typeEvenement: 'ZoneScindee' });
      }
    }

    alertes.push({
      zoneId: zone.id,
      nom: zone.nom,
      nbBeneficiaires,
      seuil: zone.seuilSaturation,
      saturee,
      zoneCreee,
    });
  }
  return alertes;
}

/**
 * UC-13 (moitié « scinder ») — Scinde une zone saturée en deux : crée une nouvelle zone
 * (même type, même seuil de saturation que l'originale) et y déplace la moitié la plus
 * récemment rattachée des bénéficiaires de la zone d'origine (répartition simple par moitié,
 * à affiner si une logique géographique plus fine — sous-secteurs, proximité — est
 * nécessaire). Exposée séparément (et pas seulement appelée depuis `signalerZonesSaturees`)
 * pour permettre à un Superviseur/Administrateur de scinder manuellement une zone qui n'a
 * pas encore dépassé son seuil (prévention) via `POST /v1/zones/:id/scinder`.
 */
export async function scinderZone(zoneId: string, acteur: ActeurAudit) {
  const zone = await prisma.zone.findUnique({ where: { id: zoneId } });
  if (!zone) throw new ErreurMetier(404, 'ZONE_INTROUVABLE', 'Zone introuvable');

  const beneficiairesZone = await prisma.beneficiaire.findMany({
    where: { zoneId },
    orderBy: { id: 'asc' },
  });

  if (beneficiairesZone.length < 2) {
    throw new ErreurMetier(
      409,
      'ZONE_NON_SCINDABLE',
      'La zone ne compte pas assez de bénéficiaires pour être scindée'
    );
  }

  const nouvelleZone = await prisma.zone.create({
    data: {
      nom: `${zone.nom} (bis)`,
      type: zone.type,
      seuilSaturation: zone.seuilSaturation,
    },
  });

  const moitie = Math.ceil(beneficiairesZone.length / 2);
  const aDeplacer = beneficiairesZone.slice(moitie);

  await prisma.beneficiaire.updateMany({
    where: { id: { in: aDeplacer.map((b) => b.id) } },
    data: { zoneId: nouvelleZone.id },
  });

  await enregistrerAudit({
    acteur,
    action: 'ScissionZone',
    cibleType: 'Zone',
    cibleId: zone.id,
    motif: `Scission vers "${nouvelleZone.nom}" (${nouvelleZone.id}) : ${aDeplacer.length} bénéficiaire(s) déplacé(s) sur ${beneficiairesZone.length}`,
  });

  return nouvelleZone;
}

/** PARTIE C — GET /v1/gestionnaires/mon-portefeuille : demandes rattachées à un gestionnaire (paginé) */
export async function listerPortefeuilleGestionnaire(gestionnaireId: string, pagination: ParamsPagination) {
  const where = { gestionnaireRattacheId: gestionnaireId };
  const [donnees, total] = await Promise.all([
    prisma.demandeAbonnement.findMany({
      where,
      include: { typeAbonnement: true, paiements: true },
      orderBy: { dateCreation: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.demandeAbonnement.count({ where }),
  ]);
  return { donnees, total };
}

/**
 * PARTIE E (mobile) — UC-10 : liste paginée des dossiers de candidature affectés au
 * gestionnaire traitant connecté (AffectationCandidature.gestionnaireTraitantId), toutes
 * affectations confondues (`EnAttente`/`Affectee`/`Exceptionnelle`), triées de la plus
 * récente à la plus ancienne. Inclut la candidature et ses notes de préfiltrage (UC-08) pour
 * que l'écran mobile affiche le score sans appel supplémentaire.
 */
export async function listerAffectationsGestionnaire(gestionnaireId: string, pagination: ParamsPagination) {
  const where = { gestionnaireTraitantId: gestionnaireId };
  const [donnees, total] = await Promise.all([
    prisma.affectationCandidature.findMany({
      where,
      include: { candidature: { include: { notes: true } } },
      orderBy: { dateAffectation: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.affectationCandidature.count({ where }),
  ]);
  return { donnees, total };
}

/**
 * UC-23/24 — Calcule les 3 indicateurs de mentorat d'un gestionnaire stagiaire à partir des
 * données réelles de son portefeuille, depuis sa date de création (début du mentorat) :
 *
 * - `tauxValidation` : part des demandes rattachées au stagiaire et arrivées à leur terme
 *   (statut `Validee` ou `Expiree`) qui ont effectivement été validées (paiement confirmé),
 *   plutôt qu'expirées faute de paiement.
 * - `delaiMoyenHeures` : délai moyen, en heures, entre la création d'une demande validée et
 *   la confirmation de son premier paiement — mesure la réactivité du stagiaire.
 * - `ecartsReconciliation` : nombre de réconciliations (UC-17, `Reconciliation`) du stagiaire
 *   signalées en écart (`statutAlerte = 'EcartDetecte'`) depuis le début du mentorat.
 *
 * Correction (gap confirmé) — `certifierGestionnaireStagiaire` recevait auparavant ces trois
 * valeurs directement dans le corps de la requête HTTP (`req.body`), sans aucun calcul à
 * partir des données réelles : un appelant pouvait donc faire certifier n'importe quel
 * stagiaire en inventant des indicateurs favorables. Cette fonction est le seul point qui les
 * calcule désormais ; `certifierGestionnaireStagiaire` ne les accepte plus en entrée.
 */
export async function calculerIndicateursMentorat(gestionnaireId: string) {
  const gestionnaire = await prisma.gestionnaire.findUnique({ where: { id: gestionnaireId } });
  if (!gestionnaire) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire introuvable');

  const depuis = gestionnaire.dateCreation;

  const demandesTraitees = await prisma.demandeAbonnement.findMany({
    where: {
      gestionnaireRattacheId: gestionnaireId,
      dateCreation: { gte: depuis },
      statut: { in: ['Validee', 'Expiree'] },
    },
    include: { paiements: true },
  });

  const nbDemandesTraitees = demandesTraitees.length;
  const nbValidees = demandesTraitees.filter((d) => d.statut === 'Validee').length;
  // Aucune demande traitée = aucune preuve de fiabilité : on ne certifie pas « par défaut »,
  // d'où un taux de 0 (qui échouera au seuil) plutôt qu'un taux de 1 ou une division par zéro.
  const tauxValidation = nbDemandesTraitees > 0 ? nbValidees / nbDemandesTraitees : 0;

  const delaisHeures = demandesTraitees
    .filter((d) => d.statut === 'Validee')
    .map((d) => {
      const premierPaiementConfirme = d.paiements
        .filter((p) => p.statutConfirmation === 'Confirme')
        .sort((a, b) => a.dateEncaissement.getTime() - b.dateEncaissement.getTime())[0];
      if (!premierPaiementConfirme) return null;
      return (premierPaiementConfirme.dateEncaissement.getTime() - d.dateCreation.getTime()) / 3_600_000;
    })
    .filter((valeur): valeur is number => valeur !== null);

  const delaiMoyenHeures =
    delaisHeures.length > 0 ? delaisHeures.reduce((somme, v) => somme + v, 0) / delaisHeures.length : 0;

  const reconciliations = await prisma.reconciliation.findMany({
    where: { gestionnaireId, date: { gte: depuis } },
  });
  const ecartsReconciliation = reconciliations.filter((r) => r.statutAlerte === 'EcartDetecte').length;

  return {
    gestionnaireId,
    periodeDepuis: depuis,
    nbDemandesTraitees,
    tauxValidation,
    delaiMoyenHeures,
    ecartsReconciliation,
  };
}

/** UC-23 — Mentorer un gestionnaire stagiaire (suivi, pas de transition d'état ici) */
export async function consulterIndicateursMentorat(gestionnaireId: string) {
  const gestionnaire = await prisma.gestionnaire.findUnique({
    where: { id: gestionnaireId },
    include: { mentor: true },
  });
  if (!gestionnaire) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire introuvable');

  const indicateurs = await calculerIndicateursMentorat(gestionnaireId);
  return { ...gestionnaire, indicateurs };
}

/** UC-24 — Certifier un gestionnaire stagiaire à l'issue de la période probatoire */
export async function certifierGestionnaireStagiaire(gestionnaireId: string, acteur: ActeurAudit) {
  const gestionnaire = await prisma.gestionnaire.findUnique({ where: { id: gestionnaireId } });
  if (!gestionnaire) throw new ErreurMetier(404, 'GESTIONNAIRE_INTROUVABLE', 'Gestionnaire introuvable');
  if (gestionnaire.statut !== 'Stagiaire') {
    throw new ErreurMetier(409, 'STATUT_INVALIDE', "Le gestionnaire n'est pas en période de stage");
  }

  const indicateurs = await calculerIndicateursMentorat(gestionnaireId);

  // Seuils paramétrables par l'administrateur (valeurs par défaut ici)
  const estCertifiable =
    indicateurs.tauxValidation >= 0.9 &&
    indicateurs.ecartsReconciliation <= 1 &&
    indicateurs.delaiMoyenHeures <= 24;

  if (estCertifiable) {
    const certifie = await prisma.gestionnaire.update({
      where: { id: gestionnaireId },
      data: { statut: 'Actif', mentorId: null, dateFinMentorat: null, nbProlongationsMentorat: 0 },
    });

    await enregistrerAudit({
      acteur,
      action: 'CertificationGestionnaire',
      cibleType: 'Gestionnaire',
      cibleId: gestionnaireId,
      motif: `tauxValidation=${indicateurs.tauxValidation}, ecartsReconciliation=${indicateurs.ecartsReconciliation}, delaiMoyenHeures=${indicateurs.delaiMoyenHeures}`,
    });

    await envoyerNotification({ destinataireId: gestionnaireId, typeEvenement: 'CertificationGestionnaire' });

    // Correction (gap confirmé contre le rapport, UC-23/24 p.16) — « ... et le mentor reçoit
    // une récompense ». Rien ne créditait jusqu'ici de récompense au mentor à la certification
    // de son stagiaire : on crédite désormais un montant forfaitaire (paramétrable par
    // l'administrateur, valeur par défaut ici) sur `recompenseMentoratTotale`.
    if (gestionnaire.mentorId) {
      await prisma.gestionnaire.update({
        where: { id: gestionnaire.mentorId },
        data: { recompenseMentoratTotale: { increment: RECOMPENSE_MENTORAT_PAR_DEFAUT } },
      });
      await enregistrerAudit({
        acteur,
        action: 'RecompenseMentoratCreditee',
        cibleType: 'Gestionnaire',
        cibleId: gestionnaire.mentorId,
        motif: `Certification du stagiaire ${gestionnaireId} : +${RECOMPENSE_MENTORAT_PAR_DEFAUT}`,
      });
      await envoyerNotification({ destinataireId: gestionnaire.mentorId, typeEvenement: 'CertificationGestionnaire' });
    }

    return { ...certifie, indicateurs };
  }

  // Correction (gap confirmé contre le rapport, UC-23/24 p.16) — le rapport prévoit 3 issues :
  // certification, prolongation (une seule fois), ou clôture sans récompense. Le code ne
  // distinguait pas la 1ère évaluation insuffisante (→ prolongation) d'une 2nde toujours
  // insuffisante (→ clôture) : il prolongeait indéfiniment. `nbProlongationsMentorat` porte
  // ce compte.
  if (gestionnaire.nbProlongationsMentorat < 1) {
    // Prolongation du mentorat (la première et unique fois) — simplifié ici en +30 jours
    const dateFinMentorat = new Date();
    dateFinMentorat.setDate(dateFinMentorat.getDate() + 30);
    const prolonge = await prisma.gestionnaire.update({
      where: { id: gestionnaireId },
      data: { dateFinMentorat, nbProlongationsMentorat: { increment: 1 } },
    });

    await enregistrerAudit({
      acteur,
      action: 'ProlongationMentorat',
      cibleType: 'Gestionnaire',
      cibleId: gestionnaireId,
      motif: `Indicateurs insuffisants : tauxValidation=${indicateurs.tauxValidation}, ecartsReconciliation=${indicateurs.ecartsReconciliation}, delaiMoyenHeures=${indicateurs.delaiMoyenHeures}`,
    });

    await envoyerNotification({ destinataireId: gestionnaireId, typeEvenement: 'ProlongationMentorat' });
    if (gestionnaire.mentorId) {
      await envoyerNotification({ destinataireId: gestionnaire.mentorId, typeEvenement: 'ProlongationMentorat' });
    }

    return { ...prolonge, indicateurs };
  }

  // Seconde évaluation toujours insuffisante, après la prolongation déjà accordée : clôture
  // sans certification ni récompense. Le compte quitte le statut « Stagiaire » (ici : Inactif)
  // sans jamais passer par « Actif ».
  const clos = await prisma.gestionnaire.update({
    where: { id: gestionnaireId },
    data: { statut: 'Inactif', mentorId: null, dateFinMentorat: null },
  });

  await enregistrerAudit({
    acteur,
    action: 'MentoratClosSansCertification',
    cibleType: 'Gestionnaire',
    cibleId: gestionnaireId,
    motif: `Indicateurs toujours insuffisants après prolongation : tauxValidation=${indicateurs.tauxValidation}, ecartsReconciliation=${indicateurs.ecartsReconciliation}, delaiMoyenHeures=${indicateurs.delaiMoyenHeures}`,
  });

  await envoyerNotification({ destinataireId: gestionnaireId, typeEvenement: 'MentoratClosSansCertification' });
  if (gestionnaire.mentorId) {
    await envoyerNotification({ destinataireId: gestionnaire.mentorId, typeEvenement: 'MentoratClosSansCertification' });
  }

  return { ...clos, indicateurs };
}

/**
 * §3.7 — Valider (ou rejeter) une affectation Exceptionnelle de candidature.
 * Seul un Superviseur ou un Administrateur peut statuer sur une affectation au statut
 * `Exceptionnelle` (créée par exemple lors d'une réaffectation de portefeuille, UC-12).
 * - decision 'Validee'  : l'affectation passe au statut `Affectee` (confirmée en l'état,
 *   avec le gestionnaire traitant déjà renseigné) ; `validationAdminId` est rempli.
 * - decision 'Rejetee'  : l'affectation est remise en attente d'un nouvel aiguillage
 *   (`EnAttente`, gestionnaireTraitantId vidé) ; `validationAdminId` trace qui a rejeté.
 * Dans les deux cas, `dateValidation` et `commentaireValidation` sont renseignés, et
 * l'action est historisée dans le journal d'audit générique.
 */
export async function validerAffectationExceptionnelle(
  affectationId: string,
  decision: 'Validee' | 'Rejetee',
  acteur: ActeurAudit,
  commentaire?: string
) {
  const affectation = await prisma.affectationCandidature.findUnique({ where: { id: affectationId } });
  if (!affectation) {
    throw new ErreurMetier(404, 'AFFECTATION_INTROUVABLE', 'Affectation de candidature introuvable');
  }
  if (affectation.statut !== 'Exceptionnelle') {
    throw new ErreurMetier(
      409,
      'STATUT_INVALIDE',
      "Seule une affectation au statut 'Exceptionnelle' peut être validée ou rejetée"
    );
  }

  const miseAJour = await prisma.affectationCandidature.update({
    where: { id: affectationId },
    data: {
      statut: decision === 'Validee' ? 'Affectee' : 'EnAttente',
      gestionnaireTraitantId: decision === 'Validee' ? affectation.gestionnaireTraitantId : null,
      validationAdminId: acteur.id,
      dateValidation: new Date(),
      commentaireValidation: commentaire,
    },
  });

  await enregistrerAudit({
    acteur,
    action: 'ValidationAffectationExceptionnelle',
    cibleType: 'AffectationCandidature',
    cibleId: affectationId,
    motif: commentaire ?? decision,
  });

  return miseAJour;
}

/** Liste paginée des affectations en attente de validation (statut Exceptionnelle), pour un Superviseur/Administrateur. */
export async function listerAffectationsExceptionnelles(pagination: ParamsPagination) {
  const where = { statut: 'Exceptionnelle' as const };
  const [donnees, total] = await Promise.all([
    prisma.affectationCandidature.findMany({
      where,
      include: { candidature: true },
      orderBy: { dateAffectation: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.affectationCandidature.count({ where }),
  ]);
  return { donnees, total };
}
