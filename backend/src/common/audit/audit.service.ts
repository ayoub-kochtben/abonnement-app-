import { prisma } from '../../prisma';
import { Role } from '../middleware/auth';
import { ParamsPagination } from '../utils/pagination';

/**
 * Un Bénéficiaire ne produit jamais d'action de gestion auditée par ce journal : c'est
 * toujours `autoriser(...)` (middleware de contrôle d'accès, cf. auth.ts) qui garantit cela
 * à l'exécution sur chaque route appelant enregistrerAudit(). On garde malgré tout `role`
 * typé en `Role` (plutôt qu'en un sous-type excluant 'Beneficiaire') pour que `req.auth` —
 * dont le rôle est nécessairement un `Role` complet côté Express — soit passable tel quel à
 * chaque site d'appel, sans cast ; la coercition vers `TypeActeurAudit` (l'enum Prisma, qui
 * lui exclut bien 'Beneficiaire') est faite une seule fois, défensivement, dans enregistrerAudit.
 */
export type RoleActeurAudit = Exclude<Role, 'Beneficiaire'>;

export interface ActeurAudit {
  id: string;
  role: Role;
}

export interface EnregistrerAuditDTO {
  acteur: ActeurAudit;
  /** Nom de l'action, au format PascalCase (ex: 'CreationTypeAbonnement'). */
  action: string;
  /** Type de l'entité ciblée (ex: 'TypeAbonnement', 'Gestionnaire'). */
  cibleType: string;
  cibleId?: string;
  motif?: string;
}

/**
 * Historise une action de gestionnaire, superviseur, administrateur ou système (cf. §3.7 :
 * « toute action de gestionnaire, superviseur ou administrateur est historisée (auteur,
 * horodatage, motif) »). À appeler depuis chaque service après une écriture de ce type.
 * Ne doit jamais faire échouer l'action métier qu'elle trace : une panne d'audit n'empêche
 * pas l'action elle-même, mais est bien remontée en journal serveur pour investigation.
 */
export async function enregistrerAudit(dto: EnregistrerAuditDTO) {
  // Garde défensive : seul un Gestionnaire/Superviseur/Administrateur/Systeme devrait jamais
  // atteindre ce point (les routes appelantes sont toutes protégées par `autoriser(...)`,
  // qui exclut 'Beneficiaire'). Si ce cas se produit malgré tout (bug d'appel, route mal
  // protégée...), on ne tente pas d'écrire une valeur invalide pour l'enum Prisma
  // TypeActeurAudit : on journalise l'anomalie côté serveur et on abandonne l'écriture,
  // sans jamais faire échouer l'action métier tracée (cf. commentaire plus haut).
  if (dto.acteur.role === 'Beneficiaire') {
    console.error("enregistrerAudit() appelé avec un acteur de rôle 'Beneficiaire' — ignoré", dto);
    return null;
  }

  try {
    return await prisma.journalAudit.create({
      data: {
        acteurId: dto.acteur.id,
        typeActeur: dto.acteur.role,
        action: dto.action,
        cibleType: dto.cibleType,
        cibleId: dto.cibleId,
        motif: dto.motif,
      },
    });
  } catch (err) {
    console.error('Échec d\'écriture dans le journal d\'audit', { dto, err });
    return null;
  }
}

/** Consultation paginée du journal, filtrable par cible et/ou par auteur (réservé Administrateur). */
export async function listerAudit(
  filtres: { cibleType?: string; cibleId?: string; acteurId?: string },
  pagination: ParamsPagination
) {
  const where = {
    ...(filtres.cibleType ? { cibleType: filtres.cibleType } : {}),
    ...(filtres.cibleId ? { cibleId: filtres.cibleId } : {}),
    ...(filtres.acteurId ? { acteurId: filtres.acteurId } : {}),
  };
  const [donnees, total] = await Promise.all([
    prisma.journalAudit.findMany({
      where,
      orderBy: { horodatage: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.journalAudit.count({ where }),
  ]);
  return { donnees, total };
}

/** Acteur conventionnel utilisé par les tâches planifiées (ordonnanceur) qui n'ont pas de req.auth. */
export const ACTEUR_SYSTEME: ActeurAudit = { id: 'systeme-ordonnanceur', role: 'Systeme' };
