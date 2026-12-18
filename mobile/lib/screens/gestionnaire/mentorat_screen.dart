import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// Onglet « Mon mentorat » (UC-23). Contenu embarqué dans le shell `PortefeuilleScreen`
/// (pas de Scaffold/AppBar propre). `GET /v1/gestionnaires/:id/indicateurs-mentorat`
/// (déjà exposée côté API) avec l'identifiant du gestionnaire connecté : le contrôle
/// d'accès du backend n'autorise un rôle Gestionnaire qu'à consulter ses propres
/// indicateurs (`req.auth!.sub === req.params.id`).
///
/// Deux situations possibles selon le statut renvoyé :
/// - `Stagiaire` : le gestionnaire est lui-même en cours de mentorat → on affiche son
///   mentor et ses indicateurs de progression (taux de validation, délai moyen,
///   écarts de réconciliation).
/// - `Actif` avec `recompenseMentoratTotale > 0` : le gestionnaire a déjà certifié au
///   moins un stagiaire en tant que mentor → on affiche ce bilan (seul signal exposé par
///   l'API pour détecter un rôle de mentor, `Gestionnaire.filleuls` n'étant pas inclus
///   dans la réponse de cet endpoint).
class MentoratScreen extends StatefulWidget {
  const MentoratScreen({super.key});

  @override
  State<MentoratScreen> createState() => _MentoratScreenState();
}

class _MentoratScreenState extends State<MentoratScreen> {
  Map<String, dynamic>? _donnees;
  Object? _erreur;
  bool _chargement = true;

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
      final gestionnaireId = context.read<SessionProvider>().utilisateurId!;
      final reponse = await ApiService.instance.get('/gestionnaires/$gestionnaireId/indicateurs-mentorat');
      setState(() => _donnees = reponse as Map<String, dynamic>);
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  String _date(dynamic valeur) {
    if (valeur == null) return '—';
    final date = DateTime.tryParse(valeur.toString());
    if (date == null) return '—';
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) return const Center(child: CircularProgressIndicator());

    final donnees = _donnees;
    if (donnees == null) {
      return RefreshIndicator(
        onRefresh: _charger,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [ErreurBanniere(erreur: _erreur)],
        ),
      );
    }

    final statut = donnees['statut'] as String? ?? 'Actif';
    final mentor = donnees['mentor'] as Map<String, dynamic>?;
    final indicateurs = (donnees['indicateurs'] as Map<String, dynamic>?) ?? const {};
    final recompenseMentor = double.tryParse(donnees['recompenseMentoratTotale']?.toString() ?? '0') ?? 0;
    final nbProlongations = donnees['nbProlongationsMentorat'] as int? ?? 0;
    final estStagiaire = statut == 'Stagiaire';
    final estMentorCertifiant = recompenseMentor > 0;

    return RefreshIndicator(
      onRefresh: _charger,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErreurBanniere(erreur: _erreur),
          if (estStagiaire) ...[
            Card(
              color: AppTheme.bleuMarine,
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Mon mentorat', style: TextStyle(color: Colors.white70)),
                    const SizedBox(height: 4),
                    Text(
                      mentor != null ? 'Mentor : ${mentor['identite'] ?? '—'}' : 'Aucun mentor assigné',
                      style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Fin de mentorat prévue le ${_date(donnees['dateFinMentorat'])}',
                      style: const TextStyle(color: AppTheme.orAccent, fontWeight: FontWeight.bold),
                    ),
                    if (nbProlongations > 0) ...[
                      const SizedBox(height: 4),
                      Text('Prolongation(s) accordée(s) : $nbProlongations', style: const TextStyle(color: Colors.white70)),
                    ],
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
                    const Text('Mes indicateurs de progression', style: TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                    const SizedBox(height: 4),
                    Text(
                      'Calculés depuis le ${_date(indicateurs['periodeDepuis'])} (${indicateurs['nbDemandesTraitees'] ?? 0} demande(s) traitée(s))',
                      style: const TextStyle(fontSize: 12.5, color: Colors.grey),
                    ),
                    const SizedBox(height: 12),
                    _ligneIndicateur(
                      'Taux de validation',
                      '${(((indicateurs['tauxValidation'] as num?) ?? 0) * 100).toStringAsFixed(0)} %',
                    ),
                    _ligneIndicateur(
                      'Délai moyen de paiement',
                      '${((indicateurs['delaiMoyenHeures'] as num?) ?? 0).toStringAsFixed(1)} h',
                    ),
                    _ligneIndicateur(
                      'Écarts de réconciliation',
                      '${indicateurs['ecartsReconciliation'] ?? 0}',
                    ),
                  ],
                ),
              ),
            ),
          ] else if (estMentorCertifiant) ...[
            Card(
              color: AppTheme.bleuMarine,
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('En tant que mentor', style: TextStyle(color: Colors.white70)),
                    const SizedBox(height: 4),
                    Text(
                      '${recompenseMentor.toStringAsFixed(2)} pts de récompense cumulée',
                      style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Créditée à chaque certification réussie d\'un stagiaire que vous avez mentoré.',
                      style: TextStyle(color: Colors.white70, fontSize: 12.5),
                    ),
                  ],
                ),
              ),
            ),
          ] else
            const Padding(
              padding: EdgeInsets.only(top: 48),
              child: Center(
                child: Text(
                  "Vous n'êtes ni en cours de mentorat, ni mentor d'un stagiaire pour le moment.",
                  textAlign: TextAlign.center,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _ligneIndicateur(String libelle, String valeur) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(libelle),
          Text(valeur, style: const TextStyle(fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}
