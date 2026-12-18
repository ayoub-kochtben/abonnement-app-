import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/candidature_gestionnaire.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// UC-06 — Candidature spontanée d'un Bénéficiaire pour devenir Gestionnaire.
/// Accessible depuis le profil/menu de l'écran d'accueil Bénéficiaire
/// (cf. `offres_screen.dart`). `POST /v1/candidatures` avec
/// `voieAcces: 'Spontanee'`, `beneficiaireId` = le bénéficiaire connecté lui-même
/// (aucun `gestionnaireCooptantId`, à la différence de la cooptation, UC-07). Le
/// candidat auto-évalue son profil sur les 8 critères pondérés (§3.3.3 des SFG),
/// ce qui déclenche immédiatement le préfiltrage automatique (UC-08) côté serveur,
/// exactement comme `coopter_candidat_screen.dart` côté Gestionnaire.
class DevenirGestionnaireScreen extends StatefulWidget {
  const DevenirGestionnaireScreen({super.key});

  @override
  State<DevenirGestionnaireScreen> createState() => _DevenirGestionnaireScreenState();
}

/// Libellés et bornes (0..poids, cf. §3.3.3 des SFG) des 8 critères du barème pondéré. L'ordre
/// et les poids reproduisent exactement `CRITERES_PONDERES` (gestionnaires.service.ts) — mêmes
/// valeurs que `coopter_candidat_screen.dart`.
const Map<String, _Critere> _criteres = {
  'identite': _Critere('Identité / dossier complet', 10),
  'anciennete': _Critere('Mon ancienneté en tant que bénéficiaire', 10),
  'regulariteDePaiement': _Critere('Ma régularité de paiement', 15),
  'motivation': _Critere('Ma motivation', 15),
  'experience': _Critere('Mon expérience pertinente', 15),
  'parrainages': _Critere('Parrainages que j\'ai effectués', 10),
  'disponibilite': _Critere('Ma disponibilité', 15),
  'zone': _Critere('Couverture de ma zone', 10),
};

class _Critere {
  final String libelle;
  final int poidsMax;
  const _Critere(this.libelle, this.poidsMax);
}

class _DevenirGestionnaireScreenState extends State<DevenirGestionnaireScreen> {
  final _regionController = TextEditingController();
  final Map<String, double> _notes = {
    for (final entry in _criteres.entries) entry.key: (entry.value.poidsMax / 2),
  };

  bool _enCours = false;
  Object? _erreur;
  CandidatureGestionnaire? _resultat;

  @override
  void dispose() {
    _regionController.dispose();
    super.dispose();
  }

  bool get _champsValides => _regionController.text.trim().isNotEmpty;

  Future<void> _soumettre() async {
    if (!_champsValides) {
      setState(() => _erreur = Exception('Veuillez indiquer votre région.'));
      return;
    }
    setState(() {
      _enCours = true;
      _erreur = null;
    });
    try {
      final beneficiaireId = context.read<SessionProvider>().utilisateurId!;
      final reponse = await ApiService.instance.post('/candidatures', corps: {
        'beneficiaireId': beneficiaireId,
        'voieAcces': 'Spontanee',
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
      appBar: AppBar(title: const Text('Devenir gestionnaire')),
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
          recevable ? 'Candidature recevable' : 'Candidature bloquée',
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
              ? 'Votre dossier a été transmis à un gestionnaire traitant (aiguillage automatique). '
                  'Vous serez notifié de la suite donnée.'
              : 'Score insuffisant (minimum 60/100) pour le moment : vous pourrez déposer une '
                  'nouvelle candidature ultérieurement.',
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
        const Text(
          "Vous souhaitez rejoindre le réseau des gestionnaires de terrain ? Déposez votre "
          'candidature spontanée ci-dessous : elle sera automatiquement préfiltrée et notée '
          '(UC-08), puis, si elle est recevable, aiguillée vers un gestionnaire traitant '
          '(UC-09).',
          style: TextStyle(color: Colors.grey),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Votre région', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                const SizedBox(height: 12),
                TextField(
                  controller: _regionController,
                  decoration: const InputDecoration(labelText: 'Région'),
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
                const Text('Auto-évaluation (UC-08)', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                const SizedBox(height: 4),
                const Text(
                  'Notez votre profil sur chaque critère ; le score global sur 100 et la '
                  'recevabilité (≥ 60) sont calculés automatiquement.',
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
          icon: const Icon(Icons.work_outline),
          label: const Text('Soumettre ma candidature'),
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
