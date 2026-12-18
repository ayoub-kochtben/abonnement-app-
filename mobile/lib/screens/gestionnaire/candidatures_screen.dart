import 'package:flutter/material.dart';
import '../../models/affectation_candidature.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';
import 'coopter_candidat_screen.dart';

/// Onglet « Candidatures » (UC-07 coopter un candidat, UC-10 traiter une candidature).
/// Contenu embarqué dans le shell `PortefeuilleScreen` (pas de Scaffold/AppBar propre,
/// même convention que les onglets du profil Bénéficiaire). `GET
/// /v1/candidatures/mes-affectations` liste les dossiers affectés au gestionnaire
/// connecté ; un dossier encore `Recevable` peut recevoir un avis motivé
/// (`POST /v1/candidatures/:id/avis`).
class CandidaturesScreen extends StatefulWidget {
  const CandidaturesScreen({super.key});

  @override
  State<CandidaturesScreen> createState() => _CandidaturesScreenState();
}

class _CandidaturesScreenState extends State<CandidaturesScreen> {
  List<AffectationCandidature>? _affectations;
  Object? _erreur;
  bool _chargement = true;
  String? _avisEnCoursPourId;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      final reponse = await ApiService.instance.get('/candidatures/mes-affectations');
      final donnees = (reponse['donnees'] as List? ?? []);
      setState(() {
        _affectations = donnees.map((e) => AffectationCandidature.fromJson(e as Map<String, dynamic>)).toList();
      });
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _coopter() async {
    final resultat = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const CoopterCandidatScreen()),
    );
    if (resultat == true) _charger();
  }

  Future<void> _donnerAvis(AffectationCandidature affectation, String avis) async {
    final confirme = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Confirmer votre avis'),
        content: Text(
          avis == 'Favorable'
              ? 'Confirmer un avis favorable pour ce dossier ?'
              : 'Confirmer un avis défavorable pour ce dossier ?',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('Annuler')),
          ElevatedButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('Confirmer')),
        ],
      ),
    );
    if (confirme != true) return;

    setState(() => _avisEnCoursPourId = affectation.id);
    try {
      await ApiService.instance.post('/candidatures/${affectation.candidatureId}/avis', corps: {'avis': avis});
      await _charger();
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _avisEnCoursPourId = null);
    }
  }

  Color _couleurStatut(String statut) {
    switch (statut) {
      case 'Recevable':
        return AppTheme.orAccent;
      case 'Acceptee':
        return Colors.green;
      case 'Refusee':
      case 'Bloquee':
        return Colors.red;
      case 'Ajournee':
        return Colors.blueGrey;
      default:
        return Colors.grey;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) return const Center(child: CircularProgressIndicator());

    return RefreshIndicator(
      onRefresh: _charger,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErreurBanniere(erreur: _erreur),
          ElevatedButton.icon(
            icon: const Icon(Icons.person_add_alt_1),
            label: const Text('Coopter un candidat'),
            onPressed: _coopter,
          ),
          const SizedBox(height: 16),
          if (_affectations == null || _affectations!.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 32),
              child: Center(child: Text('Aucun dossier de candidature affecté pour le moment.')),
            )
          else
            ..._affectations!.map(_carteAffectation),
        ],
      ),
    );
  }

  Widget _carteAffectation(AffectationCandidature affectation) {
    final candidature = affectation.candidature;
    final enCours = _avisEnCoursPourId == affectation.id;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Dossier #${candidature.id.substring(0, 8)}',
                    style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _couleurStatut(candidature.statut).withOpacity(0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    candidature.libelleStatut,
                    style: TextStyle(color: _couleurStatut(candidature.statut), fontWeight: FontWeight.bold, fontSize: 12),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text('Voie d\'accès : ${candidature.libelleVoieAcces}'),
            Text('Région : ${candidature.regionCandidat}'),
            if (candidature.scoreGlobal != null) Text('Score : ${candidature.scoreGlobal}/100'),
            Text(
              'Affecté le ${affectation.dateAffectation.day.toString().padLeft(2, '0')}/'
              '${affectation.dateAffectation.month.toString().padLeft(2, '0')}/${affectation.dateAffectation.year}',
              style: TextStyle(color: Colors.grey.shade600, fontSize: 12.5),
            ),
            if (affectation.traitable) ...[
              const SizedBox(height: 12),
              if (enCours)
                const Center(child: CircularProgressIndicator())
              else
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.thumb_down_alt_outlined, color: Colors.red),
                        label: const Text('Défavorable'),
                        onPressed: () => _donnerAvis(affectation, 'Defavorable'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: ElevatedButton.icon(
                        icon: const Icon(Icons.thumb_up_alt_outlined),
                        label: const Text('Favorable'),
                        onPressed: () => _donnerAvis(affectation, 'Favorable'),
                      ),
                    ),
                  ],
                ),
            ],
          ],
        ),
      ),
    );
  }
}
