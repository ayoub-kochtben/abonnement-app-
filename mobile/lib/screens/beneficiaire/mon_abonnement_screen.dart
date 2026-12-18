import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/abonnement.dart';
import '../../models/type_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// Onglet « Mon abonnement » (cf. PARTIE E du NEXT_STEPS.md). Contenu embarqué
/// dans le shell `OffresScreen` (pas de Scaffold/AppBar propre).
/// GET /v1/abonnements/mine, statut avec badge coloré selon le cycle de vie
/// (§3.5 du rapport), actions pause / upgrade / downgrade / engagement annuel.
class MonAbonnementScreen extends StatefulWidget {
  const MonAbonnementScreen({super.key});

  @override
  State<MonAbonnementScreen> createState() => _MonAbonnementScreenState();
}

class _MonAbonnementScreenState extends State<MonAbonnementScreen> {
  List<Abonnement>? _abonnements;
  List<TypeAbonnement>? _typesDisponibles;
  Object? _erreur;
  bool _chargement = true;
  String? _actionEnCoursPourId;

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
      final resultats = await Future.wait([
        ApiService.instance.get('/abonnements/mine'),
        ApiService.instance.get('/types-abonnement'),
      ]);
      // Correction : /abonnements/mine renvoie désormais l'enveloppe paginée
      // { donnees, pagination }, comme /types-abonnement, /notifications et
      // /gestionnaires/mon-portefeuille — ce n'est plus un tableau brut. Cet
      // écran castait encore directement en List, ce qui provoquait une
      // exception Dart (non-ApiException) et donc la bannière d'erreur
      // générique dès l'ouverture de l'onglet « Mon abonnement ».
      final abonnementsJson = (resultats[0] as Map)['donnees'] as List? ?? [];
      final abonnements = abonnementsJson.map((e) => Abonnement.fromJson(e as Map<String, dynamic>)).toList();
      final types = ((resultats[1] as Map)['donnees'] as List)
          .map((e) => TypeAbonnement.fromJson(e as Map<String, dynamic>))
          .toList();
      if (!mounted) return;
      setState(() {
        _abonnements = abonnements;
        _typesDisponibles = types;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Color _couleurStatut(String statut) {
    switch (statut) {
      case 'Actif':
        return Colors.green;
      case 'Essai':
        return AppTheme.bleuAccent;
      case 'EnAttentePaiement':
      case 'RappelEnvoye':
        return AppTheme.orAccent;
      case 'Pause':
        return Colors.blueGrey;
      case 'Grace':
        return Colors.deepOrange;
      case 'Expire':
      case 'Annule':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  String _libelleStatut(String statut) {
    switch (statut) {
      case 'Actif':
        return 'Actif';
      case 'Essai':
        return "Période d'essai";
      case 'EnAttentePaiement':
        return 'En attente de paiement';
      case 'RappelEnvoye':
        return 'Renouvellement proche';
      case 'Pause':
        return 'En pause';
      case 'Grace':
        return 'Délai de grâce';
      case 'Expire':
        return 'Expiré';
      case 'Annule':
        return 'Annulé';
      default:
        return statut;
    }
  }

  Future<void> _executerAction(String abonnementId, Future<void> Function() action) async {
    setState(() => _actionEnCoursPourId = abonnementId);
    try {
      await action();
      await _charger();
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCoursPourId = null);
    }
  }

  Future<void> _mettreEnPause(Abonnement abonnement) async {
    final dureeJours = await _demanderDureePause();
    if (dureeJours == null) return;
    await _executerAction(abonnement.id, () async {
      await ApiService.instance.post('/abonnements/${abonnement.id}/pause', corps: {'dureeJours': dureeJours});
    });
  }

  Future<int?> _demanderDureePause() async {
    double valeur = 7;
    return showDialog<int>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setStateDialog) => AlertDialog(
          title: const Text('Mettre en pause'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('${valeur.round()} jour(s) (entre 7 et 30)'),
              Slider(
                value: valeur,
                min: 7,
                max: 30,
                divisions: 23,
                label: '${valeur.round()}',
                onChanged: (v) => setStateDialog(() => valeur = v),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Annuler')),
            ElevatedButton(onPressed: () => Navigator.of(ctx).pop(valeur.round()), child: const Text('Confirmer')),
          ],
        ),
      ),
    );
  }

  Future<void> _engagementAnnuel(Abonnement abonnement) async {
    await _executerAction(abonnement.id, () async {
      await ApiService.instance.post('/abonnements/${abonnement.id}/engagement-annuel');
    });
  }

  Future<void> _changerType(Abonnement abonnement, {required bool estUpgrade}) async {
    final choisi = await _choisirNouveauType(abonnement);
    if (choisi == null) return;
    final chemin = estUpgrade ? 'upgrade' : 'downgrade';
    await _executerAction(abonnement.id, () async {
      await ApiService.instance.post('/abonnements/${abonnement.id}/$chemin', corps: {'nouveauTypeId': choisi.id});
    });
  }

  Future<TypeAbonnement?> _choisirNouveauType(Abonnement abonnement) async {
    final autres = (_typesDisponibles ?? []).where((t) => t.id != abonnement.typeAbonnementId).toList();
    if (autres.isEmpty) return null;
    return showDialog<TypeAbonnement>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: const Text('Choisir une nouvelle offre'),
        children: autres
            .map((t) => SimpleDialogOption(
                  onPressed: () => Navigator.of(ctx).pop(t),
                  child: Text('${t.nom} — ${t.prix.toStringAsFixed(2)} ${t.devise}'),
                ))
            .toList(),
      ),
    );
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
          if (_abonnements == null || _abonnements!.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 48),
              child: Center(child: Text("Vous n'avez pas encore d'abonnement.")),
            )
          else
            ..._abonnements!.map(_carteAbonnement),
        ],
      ),
    );
  }

  Widget _carteAbonnement(Abonnement abonnement) {
    final enCours = _actionEnCoursPourId == abonnement.id;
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
                    abonnement.nomTypeAbonnement ?? 'Abonnement',
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppTheme.bleuMarine),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _couleurStatut(abonnement.statut).withOpacity(0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _libelleStatut(abonnement.statut),
                    style: TextStyle(color: _couleurStatut(abonnement.statut), fontWeight: FontWeight.bold, fontSize: 12),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            if (abonnement.dateExpiration != null)
              Text(
                "Échéance : ${abonnement.dateExpiration!.day.toString().padLeft(2, '0')}/"
                "${abonnement.dateExpiration!.month.toString().padLeft(2, '0')}/${abonnement.dateExpiration!.year}",
                style: TextStyle(color: Colors.grey.shade600),
              ),
            Text(
              abonnement.formule == 'Annuelle' ? 'Formule annuelle' : 'Formule mensuelle'
                  '${abonnement.engagement ? ' (engagement)' : ''}',
              style: TextStyle(color: Colors.grey.shade600),
            ),
            if (abonnement.statut == 'Actif') ...[
              const SizedBox(height: 12),
              if (enCours)
                const Center(child: CircularProgressIndicator())
              else
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton(onPressed: () => _mettreEnPause(abonnement), child: const Text('Pause')),
                    OutlinedButton(onPressed: () => _changerType(abonnement, estUpgrade: true), child: const Text('Upgrade')),
                    OutlinedButton(onPressed: () => _changerType(abonnement, estUpgrade: false), child: const Text('Downgrade')),
                    if (!abonnement.engagement)
                      OutlinedButton(onPressed: () => _engagementAnnuel(abonnement), child: const Text('Engagement annuel')),
                  ],
                ),
            ],
          ],
        ),
      ),
    );
  }
}