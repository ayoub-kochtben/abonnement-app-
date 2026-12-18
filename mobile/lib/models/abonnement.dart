class Abonnement {
  final String id;
  final String beneficiaireId;
  final String typeAbonnementId;
  final String? nomTypeAbonnement;
  final DateTime? dateDebut;
  final DateTime? dateExpiration;
  final String statut; // Essai | EnAttentePaiement | Actif | Pause | RappelEnvoye | Grace | Expire | Annule
  final String formule; // Mensuelle | Annuelle
  final bool engagement;

  Abonnement({
    required this.id,
    required this.beneficiaireId,
    required this.typeAbonnementId,
    this.nomTypeAbonnement,
    this.dateDebut,
    this.dateExpiration,
    required this.statut,
    required this.formule,
    required this.engagement,
  });

  factory Abonnement.fromJson(Map<String, dynamic> json) {
    return Abonnement(
      id: json['id'] as String,
      beneficiaireId: json['beneficiaireId'] as String,
      typeAbonnementId: json['typeAbonnementId'] as String,
      nomTypeAbonnement: json['typeAbonnement']?['nom'] as String?,
      dateDebut: json['dateDebut'] != null ? DateTime.tryParse(json['dateDebut']) : null,
      dateExpiration:
          json['dateExpiration'] != null ? DateTime.tryParse(json['dateExpiration']) : null,
      statut: json['statut'] as String? ?? 'Actif',
      formule: json['formule'] as String? ?? 'Mensuelle',
      engagement: json['engagement'] as bool? ?? false,
    );
  }

  bool get estActif => statut == 'Actif';
}
