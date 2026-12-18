import { prisma } from '../../prisma';
import { ErreurMetier } from '../../common/middleware/errorHandler';
import { ParamsPagination } from '../../common/utils/pagination';
import { ActeurAudit, enregistrerAudit } from '../../common/audit/audit.service';

export interface CreerTypeAbonnementDTO {
  nom: string;
  description: string;
  avantages: string[];
  duree: 'Mensuel' | 'Trimestriel' | 'Annuel';
  essaiGratuitJours?: number;
  prixInitial: { montant: number; devise: string };
}

/** UC-01 — Créer un type d'abonnement */
export async function creerTypeAbonnement(dto: CreerTypeAbonnementDTO, acteur: ActeurAudit) {
  if (!dto.avantages || dto.avantages.length === 0) {
    throw new ErreurMetier(400, 'AVANTAGES_REQUIS', 'Au moins un avantage est requis');
  }

  const type = await prisma.typeAbonnement.create({
    data: {
      nom: dto.nom,
      description: dto.description,
      avantages: dto.avantages,
      duree: dto.duree,
      essaiGratuitJours: dto.essaiGratuitJours,
      historiquePrix: {
        create: {
          montant: dto.prixInitial.montant,
          devise: dto.prixInitial.devise,
          dateDebutValidite: new Date(),
        },
      },
    },
    include: { historiquePrix: true },
  });

  await enregistrerAudit({
    acteur,
    action: 'CreationTypeAbonnement',
    cibleType: 'TypeAbonnement',
    cibleId: type.id,
  });

  return type;
}

/** UC-02 — Modifier un type d'abonnement existant */
export async function modifierTypeAbonnement(
  id: string,
  dto: Partial<Omit<CreerTypeAbonnementDTO, 'prixInitial'>>,
  acteur: ActeurAudit
) {
  const existant = await prisma.typeAbonnement.findUnique({ where: { id } });
  if (!existant) {
    throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement inexistant");
  }
  const miseAJour = await prisma.typeAbonnement.update({ where: { id }, data: dto });

  await enregistrerAudit({
    acteur,
    action: 'ModificationTypeAbonnement',
    cibleType: 'TypeAbonnement',
    cibleId: id,
  });

  return miseAJour;
}

/** UC-03 — Archiver un type d'abonnement */
export async function archiverTypeAbonnement(id: string, acteur: ActeurAudit) {
  const existant = await prisma.typeAbonnement.findUnique({ where: { id } });
  if (!existant) {
    throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement inexistant");
  }
  const archive = await prisma.typeAbonnement.update({ where: { id }, data: { statut: 'Archive' } });

  await enregistrerAudit({
    acteur,
    action: 'ArchivageTypeAbonnement',
    cibleType: 'TypeAbonnement',
    cibleId: id,
  });

  return archive;
}

export async function listerTypesAbonnement(pagination: ParamsPagination) {
  const [donnees, total] = await Promise.all([
    prisma.typeAbonnement.findMany({
      where: { statut: 'Actif' },
      skip: pagination.skip,
      take: pagination.taille,
      include: { historiquePrix: { orderBy: { dateDebutValidite: 'desc' }, take: 1 } },
    }),
    prisma.typeAbonnement.count({ where: { statut: 'Actif' } }),
  ]);
  return { donnees, total };
}

export interface CreerPromotionDTO {
  typeRemise: 'Pourcentage' | 'MontantFixe';
  valeur: number;
  dateDebut: string;
  dateFin: string;
  conditionApplication: 'PremiereSouscription' | 'OperationLimitee' | 'PalierFidelite';
  codePromo?: string;
  palierFideliteRequis?: 'Bronze' | 'Argent' | 'Or';
  portee: 'Nationale' | 'Ciblee';
}

/** UC-04 — Créer / paramétrer une promotion */
export async function creerPromotion(dto: CreerPromotionDTO, acteur: ActeurAudit) {
  if (new Date(dto.dateFin) < new Date(dto.dateDebut)) {
    throw new ErreurMetier(400, 'PERIODE_INVALIDE', 'dateFin doit être postérieure ou égale à dateDebut');
  }
  if (dto.conditionApplication === 'PalierFidelite' && !dto.palierFideliteRequis) {
    throw new ErreurMetier(400, 'PALIER_REQUIS', 'palierFideliteRequis est requis pour cette condition');
  }

  const promotion = await prisma.promotion.create({
    data: {
      typeRemise: dto.typeRemise,
      valeur: dto.valeur,
      dateDebut: new Date(dto.dateDebut),
      dateFin: new Date(dto.dateFin),
      conditionApplication: dto.conditionApplication,
      codePromo: dto.codePromo,
      palierFideliteRequis: dto.palierFideliteRequis,
      portee: dto.portee,
    },
  });

  await enregistrerAudit({
    acteur,
    action: 'CreationPromotion',
    cibleType: 'Promotion',
    cibleId: promotion.id,
  });

  return promotion;
}


/** Ajoute une nouvelle ligne d'historique tarifaire sans écraser les anciens prix. */
export async function ajouterHistoriquePrix(id: string, montant: number, devise: string, acteur: ActeurAudit) {
  if (!Number.isFinite(montant) || montant < 0 || !/^[A-Z]{3}$/.test(devise)) {
    throw new ErreurMetier(400, 'TARIF_INVALIDE', 'Montant ou devise invalide');
  }
  const type = await prisma.typeAbonnement.findUnique({ where: { id } });
  if (!type) throw new ErreurMetier(404, 'TYPE_ABONNEMENT_INTROUVABLE', "Type d'abonnement inexistant");
  const maintenant = new Date();
  await prisma.historiquePrix.updateMany({ where: { typeAbonnementId: id, dateFinValidite: null }, data: { dateFinValidite: maintenant } });
  const prix = await prisma.historiquePrix.create({ data: { typeAbonnementId: id, montant, devise, dateDebutValidite: maintenant } });
  await enregistrerAudit({ acteur, action: 'ModificationTarifAbonnement', cibleType: 'TypeAbonnement', cibleId: id, motif: `${montant} ${devise}` });
  return prix;
}

/**
 * Sélectionne, parmi les promotions valides à la date courante, la plus avantageuse
 * pour un montant de base donné (utilisé par le service Demandes & Paiements, UC-14).
 */
export async function trouverMeilleurePromotion(montantBase: number) {
  const maintenant = new Date();
  const promotions = await prisma.promotion.findMany({
    where: { dateDebut: { lte: maintenant }, dateFin: { gte: maintenant } },
  });

  let meilleure: { promotion: (typeof promotions)[number]; remise: number } | null = null;
  for (const promo of promotions) {
    const remise =
      promo.typeRemise === 'Pourcentage'
        ? (montantBase * Number(promo.valeur)) / 100
        : Number(promo.valeur);
    if (!meilleure || remise > meilleure.remise) {
      meilleure = { promotion: promo, remise };
    }
  }
  return meilleure;
}
