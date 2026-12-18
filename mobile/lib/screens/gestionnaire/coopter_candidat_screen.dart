import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/candidature_gestionnaire.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// UC-07 — Coopter un candidat gestionnaire. Formulaire : identité du candidat (saisie
/// libre, `CandidatureGestionnaire.beneficiaireId` n'est pas contrainte par une relation
/// Prisma — la création du Bénéficiaire reste hors périmètre du module, cf. §2.2.1 du
/// rapport) + région du candidat, puis notation sur les 8 critères pondérés (§3.3.3 des
/// SFG) qui déclenche immédiatement le préfiltrage automatique (UC-08) côté serveur.
/// `POST /v1/candidatures` avec `voieAcces: 'Cooptation'` et
/// `gestionnaireCooptantId` = le gestionnaire connecté.
class CoopterCandidatScreen extends StatefulWidget {
  const CoopterCandidatScreen({super.key});

  @override
  State<CoopterCandidatScreen> createState() => _CoopterCandidatScreenState();
}

/// Libellés et bornes (0..poids, cf. §3.3.3 des SFG) des 8 critères du barème pondéré. L'ordre
/// et les poids reproduisent exactement `CRITERES_PONDERES` (gestionnaires.service.ts).
const Map<String, _Critere> _criteres = {
  'identite': _Critere('Identité / dossier complet', 10),
  'anciennete': _Critere('Ancienneté en tant que bénéficiaire', 10),
  'regulariteDePaiement': _Critere('Régularité de paiement', 15),
  'motivation': _Critere('Motivation', 15),
  'experience': _Critere('Expérience pertinente', 15),
  'parrainages': _Critere('Parrainages effectués', 10),
  'disponibilite': _Critere('Disponibilité', 15),
  'zone': _Critere('Couverture de zone', 10),
};

class _Critere {
  final String libelle;
  final int poidsMax;
  const _Critere(this.libelle, this.poidsMax);
}

class _CoopterCandidatScreenState extends State<CoopterCandidatScreen> {
  final _identiteController = TextEditingController();
  final _regionController = TextEditingController();
  final Map<String, double> _notes = {
    for (final entry in _criteres.entries) entry.key: (entry.value.poidsMax / 2),
  };

  bool _enCours = false;
  Object? _erreur;
  CandidatureGestionnaire? _resultat;

  @override
  void dispose() {
    _identiteController.dispose();
    _regionController.dispose();
    super.dispose();
  }

  bool get _champsValides =>
      _identiteController.text.trim().isNotEmpty && _regionController.text.trim().isNotEmpty;

  Future<void> _soumettre() async {
    if (!_champsValides) {
      setState(() => _erreur = Exception("Veuillez saisir l'identité et la région du candidat."));
      return;
    }
    setState(() {
      _enCours = true;
      _erreur = null;
    });
    try {
      final gestionnaireId = context.read<SessionProvider>().utilisateurId!;
      final reponse = await ApiService.instance.post('/candidatures', corps: {
        'beneficiaireId': _identiteController.text.trim(),
        'voieAcces': 'Cooptation',
        'gestionnaireCooptantId': gestionnaireId,
        'regionCandidat': _regionController.text.trim(),
        'notesCriteres': _notes.map((cle, valeur) => MapEntry(cle, valeur.round())),
      });
      setState(() => _resultat = CandidatureGestionnaire.fromJson(reponse as Map<String, dynamic>));
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _enCours = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Coopter un candidat')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: _resultat != null ? _vueResultat(_resultat!) : _vueFormulaire(),
      ),
    );
  }

  Widget _vueResultat(CandidatureGestionnaire candidature) {
    final recevable = candidature.statut == 'Recevable';
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(
          recevable ? Icons.check_circle : Icons.info_outline,
          color: recevable ? Colors.green : AppTheme.orAccent,
          size: 72,
        ),
        const SizedBox(height: 16),
        Text(
          recevable ? 'Dossier recevable' : 'Dossier bloqué',
          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Text(
          'Score global : ${candidature.scoreGlobal ?? 0}/100',
          style: const TextStyle(fontSize: 16),
        ),
        const SizedBox(height: 4),
        Text(
          recevable
              ? "Le dossier a été transmis à un gestionnaire traitant (aiguillage automatique)."
              : "Score insuffisant (minimum 60/100) : le candidat peut compléter son dossier.",
          textAlign: TextAlign.center,
          style: const TextStyle(color: Colors.grey),
        ),
        const SizedBox(height: 24),
        ElevatedButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: const Text('Terminer'),
        ),
      ],
    );
  }

  Widget _vueFormulaire() {
    return SingleChildScrollView(
      child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ErreurBanniere(erreur: _erreur),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Candidat', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                const SizedBox(height: 12),
                TextField(
                  controller: _identiteController,
                  decoration: const InputDecoration(
                    labelText: 'Identité (nom ou identifiant bénéficiaire)',
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _regionController,
                  decoration: const InputDecoration(labelText: 'Région du candidat'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Évaluation (UC-08)', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                const SizedBox(height: 4),
                const Text(
                  'Noter chaque critère ; le score global sur 100 et la recevabilité (≥ 60) sont calculés automatiquement.',
                  style: TextStyle(fontSize: 12.5, color: Colors.grey),
                ),
                const SizedBox(height: 8),
                ..._criteres.entries.map(_curseurCritere),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        ElevatedButton.icon(
          icon: const Icon(Icons.person_add_alt_1),
          label: const Text('Soumettre la cooptation'),
          onPressed: _enCours ? null : _soumettre,
        ),
        if (_enCours)
          const Padding(
            padding: EdgeInsets.only(top: 16),
            child: Center(child: CircularProgressIndicator()),
          ),
      ],
      ),
    );
  }

  Widget _curseurCritere(MapEntry<String, _Critere> entry) {
    final valeur = _notes[entry.key]!;
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(child: Text(entry.value.libelle)),
              Text('${valeur.round()}/${entry.value.poidsMax}', style: const TextStyle(fontWeight: FontWeight.bold)),
            ],
          ),
          Slider(
            value: valeur,
            min: 0,
            max: entry.value.poidsMax.toDouble(),
            divisions: entry.value.poidsMax,
            onChanged: (v) => setState(() => _notes[entry.key] = v),
          ),
        ],
      ),
    );
  }
}
