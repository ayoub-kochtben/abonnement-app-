class TypeAbonnement {
  final String id;
  final String nom;
  final String description;
  final List<String> avantages;
  final String duree; // Mensuel | Trimestriel | Annuel
  final double prix;
  final String devise;
  final int? essaiGratuitJours;

  TypeAbonnement({
    required this.id,
    required this.nom,
    required this.description,
    required this.avantages,
    required this.duree,
    required this.prix,
    required this.devise,
    this.essaiGratuitJours,
  });

  factory TypeAbonnement.fromJson(Map<String, dynamic> json) {
    final historique = (json['historiquePrix'] as List?) ?? [];
    final dernierPrix = historique.isNotEmpty ? historique.first : null;
    return TypeAbonnement(
      id: json['id'] as String,
      nom: json['nom'] as String,
      description: json['description'] as String? ?? '',
      avantages: List<String>.from(json['avantages'] ?? const []),
      duree: json['duree'] as String? ?? 'Mensuel',
      prix: dernierPrix != null ? double.parse(dernierPrix['montant'].toString()) : 0,
      devise: dernierPrix != null ? dernierPrix['devise'] as String : 'TND',
      essaiGratuitJours: json['essaiGratuitJours'] as int?,
    );
  }
}
