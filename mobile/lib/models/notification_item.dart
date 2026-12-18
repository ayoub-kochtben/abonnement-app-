class NotificationItem {
  final String id;
  final String typeEvenement;
  final String canal;
  final DateTime dateEnvoi;
  final String statutEnvoi;

  NotificationItem({
    required this.id,
    required this.typeEvenement,
    required this.canal,
    required this.dateEnvoi,
    required this.statutEnvoi,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: json['id'] as String,
      typeEvenement: json['typeEvenement'] as String,
      canal: json['canal'] as String,
      dateEnvoi: DateTime.parse(json['dateEnvoi']),
      statutEnvoi: json['statutEnvoi'] as String,
    );
  }

  String get libelle {
    switch (typeEvenement) {
      case 'RappelJ3':
        return 'Rappel : votre abonnement expire bientôt';
      case 'ConfirmationPaiement':
        return 'Paiement confirmé';
      case 'EchecPaiement':
        return 'Échec du paiement';
      case 'ChangementGestionnaire':
        return 'Votre gestionnaire a changé';
      case 'FinEssai':
        return "Fin de la période d'essai";
      // Bug backend corrigé (cf. NEXT_STEPS.md, PARTIE B.4) : la reprise après pause
      // envoie désormais bien 'FinPause' et non plus 'FinEssai'.
      case 'FinPause':
        return "Fin de pause : votre abonnement a repris";
      case 'RecompenseParrainage':
        return 'Récompense de parrainage créditée';
      case 'DowngradeApplique':
        return 'Votre rétrogradation planifiée a été appliquée';
      case 'EcartReconciliationDetecte':
        return 'Écart détecté lors de la réconciliation des encaissements';
      // UC-13 : notification envoyée au(x) superviseur(s) quand une zone dépasse son seuil
      // de saturation (nouvelle valeur d'enum, ajoutée côté backend avec l'implémentation réelle
      // du comptage par zone — cf. NEXT_STEPS.md).
      case 'ZoneSatureeSignalee':
        return 'Une zone a dépassé son seuil de saturation';
      default:
        return typeEvenement;
    }
  }
}
