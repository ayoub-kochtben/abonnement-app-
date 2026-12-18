/// Note de préfiltrage automatique (UC-08) pour un critère donné du barème pondéré
/// (cf. §3.3.3 des SFG). `noteBrute` et `poids` sont sur l'échelle propre au critère
/// (0-10 ou 0-15 selon son poids), `noteFinale` est déjà ramenée sur 100 points.
class NoteCandidature {
  final String critere;
  final double noteBrute;
  final double poids;
  final double noteFinale;

  NoteCandidature({
    required this.critere,
    required this.noteBrute,
    required this.poids,
    required this.noteFinale,
  });

  factory NoteCandidature.fromJson(Map<String, dynamic> json) {
    return NoteCandidature(
      critere: json['critere'] as String,
      noteBrute: double.parse(json['noteBrute'].toString()),
      poids: double.parse(json['poids'].toString()),
      noteFinale: double.parse(json['noteFinale'].toString()),
    );
  }
}

/// Dossier de candidature à un poste de gestionnaire (UC-06/07/08/09/10/11).
class CandidatureGestionnaire {
  final String id;
  final String beneficiaireId;
  final String voieAcces; // Directe | Spontanee | Cooptation
  final String? gestionnaireCooptantId;
  final DateTime dateDepot;
  final String statut; // EnPrefiltrage | Recevable | Bloquee | Acceptee | Refusee | Ajournee
  final int? scoreGlobal;
  final String regionCandidat;
  final List<NoteCandidature> notes;

  CandidatureGestionnaire({
    required this.id,
    required this.beneficiaireId,
    required this.voieAcces,
    this.gestionnaireCooptantId,
    required this.dateDepot,
    required this.statut,
    this.scoreGlobal,
    required this.regionCandidat,
    this.notes = const [],
  });

  factory CandidatureGestionnaire.fromJson(Map<String, dynamic> json) {
    final notesJson = (json['notes'] as List?) ?? const [];
    return CandidatureGestionnaire(
      id: json['id'] as String,
      beneficiaireId: json['beneficiaireId'] as String,
      voieAcces: json['voieAcces'] as String,
      gestionnaireCooptantId: json['gestionnaireCooptantId'] as String?,
      dateDepot: DateTime.parse(json['dateDepot']),
      statut: json['statut'] as String,
      scoreGlobal: json['scoreGlobal'] as int?,
      regionCandidat: json['regionCandidat'] as String? ?? '',
      notes: notesJson.map((e) => NoteCandidature.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }

  String get libelleVoieAcces {
    switch (voieAcces) {
      case 'Cooptation':
        return 'Cooptation';
      case 'Spontanee':
        return 'Candidature spontanée';
      default:
        return 'Directe';
    }
  }

  String get libelleStatut {
    switch (statut) {
      case 'EnPrefiltrage':
        return 'En préfiltrage';
      case 'Recevable':
        return 'Recevable';
      case 'Bloquee':
        return 'Bloquée (score insuffisant)';
      case 'Acceptee':
        return 'Acceptée';
      case 'Refusee':
        return 'Refusée';
      case 'Ajournee':
        return 'Ajournée';
      default:
        return statut;
    }
  }
}
