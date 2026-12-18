class MembreGroupe {
  final String id;
  final String beneficiaireSecondaireId;
  final DateTime dateAjout;

  MembreGroupe({
    required this.id,
    required this.beneficiaireSecondaireId,
    required this.dateAjout,
  });

  factory MembreGroupe.fromJson(Map<String, dynamic> json) {
    return MembreGroupe(
      id: json['id'] as String,
      beneficiaireSecondaireId: json['beneficiaireSecondaireId'] as String,
      dateAjout: DateTime.parse(json['dateAjout'] as String),
    );
  }
}

/// Abonnement groupé (UC-31) : un bénéficiaire payeur principal souscrit pour
/// un nombre de places donné, puis rattache des bénéficiaires secondaires
/// (`membres`) jusqu'à épuisement des places.
/// POST /v1/abonnements-groupes, POST /v1/abonnements-groupes/:id/membres,
/// GET /v1/abonnements-groupes/:id.
class AbonnementGroupe {
  final String id;
  final String payeurPrincipalId;
  final String typeAbonnementId;
  final int nbPlaces;
  final List<MembreGroupe> membres;

  AbonnementGroupe({
    required this.id,
    required this.payeurPrincipalId,
    required this.typeAbonnementId,
    required this.nbPlaces,
    required this.membres,
  });

  int get placesRestantes => nbPlaces - membres.length;
  bool get estComplet => placesRestantes <= 0;

  factory AbonnementGroupe.fromJson(Map<String, dynamic> json) {
    final membresJson = (json['membres'] as List?) ?? [];
    return AbonnementGroupe(
      id: json['id'] as String,
      payeurPrincipalId: json['payeurPrincipalId'] as String,
      typeAbonnementId: json['typeAbonnementId'] as String,
      nbPlaces: json['nbPlaces'] as int,
      membres: membresJson.map((e) => MembreGroupe.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }
}
