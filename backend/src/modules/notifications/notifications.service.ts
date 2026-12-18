import { prisma } from '../../prisma';
import { ParamsPagination } from '../../common/utils/pagination';
import { envoyerEmail, envoyerSMS, envoyerPush, LIBELLES_EVENEMENT, EnvoyerFn } from './providers';

export type TypeEvenementNotification =
  | 'RappelJ3'
  | 'ConfirmationPaiement'
  | 'EchecPaiement'
  | 'ChangementGestionnaire'
  | 'FinEssai'
  | 'FinPause'
  | 'RecompenseParrainage'
  | 'EcartReconciliationDetecte'
  | 'DowngradeApplique'
  | 'ZoneSatureeSignalee'
  | 'CertificationGestionnaire'
  | 'ProlongationMentorat'
  | 'ZoneScindee'
  | 'MentoratClosSansCertification';

export interface EnvoyerNotificationDTO {
  destinataireId: string;
  typeEvenement: TypeEvenementNotification;
  canal?: 'Email' | 'SMS' | 'Push';
}

const PROVIDERS_PAR_CANAL: Record<'Email' | 'SMS' | 'Push', EnvoyerFn> = {
  Email: envoyerEmail,
  SMS: envoyerSMS,
  Push: envoyerPush,
};

/**
 * Envoie une notification à un destinataire (bénéficiaire, parrain ou gestionnaire).
 *
 * Correction (gap signalé) — cette fonction se contentait auparavant d'écrire
 * `statutEnvoi: 'Envoyee'` en base sans jamais tenter d'envoi réel. Elle délègue désormais
 * l'envoi effectif au provider du canal choisi (cf. providers.ts : Email/SMS/Push, chacun
 * simulé par défaut et remplaçable par un vrai fournisseur sans changer cette fonction), et
 * persiste le résultat réel de cette tentative (`Envoyee` ou `Echouee`) au lieu d'une valeur
 * figée. Une erreur du provider ne fait jamais échouer l'action métier qui a déclenché la
 * notification : elle est tracée dans le champ `statutEnvoi` puis journalisée côté serveur.
 */
export async function envoyerNotification(dto: EnvoyerNotificationDTO) {
  const canal = dto.canal ?? 'Push';
  const envoyer = PROVIDERS_PAR_CANAL[canal];
  const sujet = LIBELLES_EVENEMENT[dto.typeEvenement] ?? dto.typeEvenement;

  let resultat: { succes: boolean; erreur?: string };
  try {
    resultat = await envoyer(dto.destinataireId, sujet, sujet);
  } catch (err) {
    resultat = { succes: false, erreur: err instanceof Error ? err.message : 'Erreur inconnue' };
  }

  if (!resultat.succes) {
    console.error(
      `Échec d'envoi de notification (canal=${canal}, type=${dto.typeEvenement}, destinataire=${dto.destinataireId}) : ${resultat.erreur}`
    );
  }

  return prisma.notification.create({
    data: {
      destinataireId: dto.destinataireId,
      typeEvenement: dto.typeEvenement,
      canal,
      statutEnvoi: resultat.succes ? 'Envoyee' : 'Echouee',
    },
  });
}

/** UC-32 — Recevoir une notification automatique (historique consultable par le destinataire) */
export async function listerNotifications(destinataireId: string, pagination: ParamsPagination) {
  const [donnees, total] = await Promise.all([
    prisma.notification.findMany({
      where: { destinataireId },
      orderBy: { dateEnvoi: 'desc' },
      skip: pagination.skip,
      take: pagination.taille,
    }),
    prisma.notification.count({ where: { destinataireId } }),
  ]);
  return { donnees, total };
}
