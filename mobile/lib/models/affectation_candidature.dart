import 'candidature_gestionnaire.dart';

/// Affectation d'un dossier de candidature à un gestionnaire traitant (UC-09), telle que
/// renvoyée par `GET /v1/candidatures/mes-affectations` (cf. PARTIE E — Phase 2, écran
/// « Candidatures »). Englobe la candidature elle-même pour éviter un appel réseau
/// supplémentaire dans la liste.
class AffectationCandidature {
  final String id;
  final String candidatureId;
  final String? gestionnaireTraitantId;
  final DateTime dateAffectation;
  final String motif;
  final String statut; // EnAttente | Affectee | Exceptionnelle
  final CandidatureGestionnaire candidature;

  AffectationCandidature({
    required this.id,
    required this.candidatureId,
    this.gestionnaireTraitantId,
    required this.dateAffectation,
    required this.motif,
    required this.statut,
    required this.candidature,
  });

  factory AffectationCandidature.fromJson(Map<String, dynamic> json) {
    return AffectationCandidature(
      id: json['id'] as String,
      candidatureId: json['candidatureId'] as String,
      gestionnaireTraitantId: json['gestionnaireTraitantId'] as String?,
      dateAffectation: DateTime.parse(json['dateAffectation']),
      motif: json['motif'] as String? ?? '',
      statut: json['statut'] as String,
      candidature: CandidatureGestionnaire.fromJson(json['candidature'] as Map<String, dynamic>),
    );
  }

  /// Un avis (UC-10) n'a de sens que tant que la candidature est encore ouverte au
  /// traitement (pas déjà tranchée par préfiltrage, avis ou décision finale).
  bool get traitable => candidature.statut == 'Recevable';
}
