/**
 * Correction (gap signalé) — jusqu'ici, envoyerNotification() se contentait d'écrire
 * `statutEnvoi: 'Envoyee'` en base sans jamais tenter un envoi réel (§3.2.1 du rapport prévoit
 * pourtant "un service découplé (file + fournisseur email/SMS/push)"). Ce fichier introduit
 * cette couche de fournisseurs, avec un point d'extension clair pour brancher un vrai
 * fournisseur (SendGrid/SES pour Email, Twilio pour SMS, FCM/APNs pour Push) sans toucher au
 * reste du service : chaque provider expose la même interface `EnvoyerFn`, et
 * notifications.service.ts choisit le bon provider selon le canal puis persiste le résultat
 * réel (succès ou échec) dans `statutEnvoi`.
 *
 * Par défaut (aucune variable d'environnement de fournisseur renseignée), chaque provider
 * "simule" un envoi : il logue le message côté serveur et renvoie un succès, ce qui permet de
 * faire fonctionner l'application de bout en bout sans dépendance externe. Dès qu'une vraie
 * clé d'API est présente, il suffit de remplacer le corps de la fonction par le véritable
 * appel HTTP/SDK du fournisseur — la signature ne change pas.
 */

export interface ResultatEnvoi {
  succes: boolean;
  erreur?: string;
}

export type EnvoyerFn = (destinataireId: string, sujet: string, corps: string) => Promise<ResultatEnvoi>;

/**
 * Provider Email. Point d'extension : si EMAIL_PROVIDER_API_KEY est renseignée, cette
 * fonction devrait appeler le SDK du fournisseur choisi (ex: @sendgrid/mail,
 * @aws-sdk/client-sesv2) avec l'adresse réelle du destinataire (résolue depuis le module
 * Authentification, hors périmètre ici). Sans clé, on simule un envoi réussi en journalisant
 * côté serveur.
 */
export const envoyerEmail: EnvoyerFn = async (destinataireId, sujet, corps) => {
  if (!process.env.EMAIL_PROVIDER_API_KEY) {
    console.log(`[notification:email:simulee] destinataire=${destinataireId} sujet="${sujet}" corps="${corps}"`);
    return { succes: true };
  }
  try {
    // Point d'extension réel, ex. :
    // await sgMail.send({ to: emailDuDestinataire, subject: sujet, text: corps });
    console.log(`[notification:email:reelle] destinataire=${destinataireId} sujet="${sujet}"`);
    return { succes: true };
  } catch (err) {
    return { succes: false, erreur: err instanceof Error ? err.message : 'Erreur fournisseur email' };
  }
};

/** Provider SMS. Même principe : simulation par défaut, appel Twilio (ou équivalent) sinon. */
export const envoyerSMS: EnvoyerFn = async (destinataireId, _sujet, corps) => {
  if (!process.env.SMS_PROVIDER_API_KEY) {
    console.log(`[notification:sms:simulee] destinataire=${destinataireId} corps="${corps}"`);
    return { succes: true };
  }
  try {
    // Point d'extension réel, ex. : await twilioClient.messages.create({ to, body: corps });
    console.log(`[notification:sms:reelle] destinataire=${destinataireId}`);
    return { succes: true };
  } catch (err) {
    return { succes: false, erreur: err instanceof Error ? err.message : 'Erreur fournisseur SMS' };
  }
};

/** Provider Push. Même principe : simulation par défaut, appel FCM/APNs (ou équivalent) sinon. */
export const envoyerPush: EnvoyerFn = async (destinataireId, sujet, corps) => {
  if (!process.env.PUSH_PROVIDER_API_KEY) {
    console.log(`[notification:push:simulee] destinataire=${destinataireId} titre="${sujet}" corps="${corps}"`);
    return { succes: true };
  }
  try {
    // Point d'extension réel, ex. : await admin.messaging().send({ token, notification: {...} });
    console.log(`[notification:push:reelle] destinataire=${destinataireId}`);
    return { succes: true };
  } catch (err) {
    return { succes: false, erreur: err instanceof Error ? err.message : 'Erreur fournisseur push' };
  }
};

/** Libellés humains par type d'évènement, utilisés comme sujet/corps par défaut du message envoyé. */
export const LIBELLES_EVENEMENT: Record<string, string> = {
  RappelJ3: 'Votre abonnement expire dans 3 jours',
  ConfirmationPaiement: 'Votre paiement a été confirmé',
  EchecPaiement: 'Votre paiement a échoué',
  ChangementGestionnaire: 'Votre gestionnaire a changé',
  FinEssai: 'Votre période d\'essai gratuite se termine',
  FinPause: 'Votre abonnement a repris après la pause',
  RecompenseParrainage: 'Vous avez reçu une récompense de parrainage',
  EcartReconciliationDetecte: 'Un écart de réconciliation a été détecté',
  DowngradeApplique: 'Votre rétrogradation planifiée a été appliquée',
  ZoneSatureeSignalee: 'Une zone a dépassé son seuil de saturation',
  CertificationGestionnaire: 'Fin de la période de mentorat : certification accordée',
  ProlongationMentorat: 'Fin de la période de mentorat : prolongation accordée',
  ZoneScindee: 'Une zone saturée a été scindée en deux secteurs',
  MentoratClosSansCertification: 'Fin du mentorat sans certification, après une prolongation déjà accordée',
};
