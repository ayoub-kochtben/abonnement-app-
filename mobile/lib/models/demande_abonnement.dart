class DemandeAbonnement {
  final String id;
  final String beneficiaireId;
  final String typeAbonnementId;
  final double montantFinal;
  final String statut; // EnAttentePaiement | Expiree | Validee
  final DateTime dateCreation;
  final DateTime dateExpirationDemande;
  final String? gestionnaireRattacheId;

  DemandeAbonnement({
    required this.id,
    required this.beneficiaireId,
    required this.typeAbonnementId,
    required this.montantFinal,
    required this.statut,
    required this.dateCreation,
    required this.dateExpirationDemande,
    this.gestionnaireRattacheId,
  });

  factory DemandeAbonnement.fromJson(Map<String, dynamic> json) {
    return DemandeAbonnement(
      id: json['id'] as String,
      beneficiaireId: json['beneficiaireId'] as String,
      typeAbonnementId: json['typeAbonnementId'] as String,
      montantFinal: double.parse(json['montantFinal'].toString()),
      statut: json['statut'] as String,
      dateCreation: DateTime.parse(json['dateCreation']),
      dateExpirationDemande: DateTime.parse(json['dateExpirationDemande']),
      gestionnaireRattacheId: json['gestionnaireRattacheId'] as String?,
    );
  }
}
