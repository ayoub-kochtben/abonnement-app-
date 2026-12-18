import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/type_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';
import '../../widgets/app_logo.dart';
import '../login_screen.dart';
import 'souscription_screen.dart';
import 'mon_abonnement_screen.dart';
import 'fidelite_screen.dart';
import 'notifications_screen.dart';
import 'abonnement_groupe_screen.dart';
import 'devenir_gestionnaire_screen.dart';

/// Écran d'accueil du profil Bénéficiaire. Contient la navigation inférieure
/// vers Offres / Mon abonnement / Fidélité / Notifications (cf. PARTIE E du
/// NEXT_STEPS.md). Le premier onglet liste les offres (GET /v1/types-abonnement)
/// avec un bouton « Choisir » qui ouvre l'écran de souscription.
class OffresScreen extends StatefulWidget {
  const OffresScreen({super.key});

  @override
  State<OffresScreen> createState() => _OffresScreenState();
}

class _OffresScreenState extends State<OffresScreen> {
  int _ongletCourant = 0;

  static const _titres = ['Offres', 'Mon abonnement', 'Fidélité', 'Groupe', 'Notifications'];

  void _deconnecter() async {
    await context.read<SessionProvider>().deconnecter();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final onglets = [
      const _ListeOffresTab(),
      const MonAbonnementScreen(),
      const FideliteScreen(),
      const AbonnementGroupeScreen(),
      const NotificationsScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const AbonexLogo(size: 30, radius: 9),
            const SizedBox(width: 10),
            Text(_titres[_ongletCourant]),
          ],
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.person_outline),
            tooltip: 'Profil',
            onSelected: (valeur) {
              if (valeur == 'devenir_gestionnaire') {
                Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const DevenirGestionnaireScreen()),
                );
              }
            },
            itemBuilder: (context) => const [
              PopupMenuItem(
                value: 'devenir_gestionnaire',
                child: ListTile(
                  leading: Icon(Icons.work_outline),
                  title: Text('Devenir gestionnaire'),
                  contentPadding: EdgeInsets.zero,
                ),
              ),
            ],
          ),
          IconButton(
            icon: const Icon(Icons.logout),
            tooltip: 'Se déconnecter',
            onPressed: _deconnecter,
          ),
        ],
      ),
      body: IndexedStack(index: _ongletCourant, children: onglets),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _ongletCourant,
        onDestinationSelected: (index) => setState(() => _ongletCourant = index),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.local_offer_outlined), label: 'Offres'),
          NavigationDestination(icon: Icon(Icons.subscriptions_outlined), label: 'Abonnement'),
          NavigationDestination(icon: Icon(Icons.card_giftcard_outlined), label: 'Fidélité'),
          NavigationDestination(icon: Icon(Icons.groups_outlined), label: 'Groupe'),
          NavigationDestination(icon: Icon(Icons.notifications_outlined), label: 'Notifications'),
        ],
      ),
    );
  }
}

class _ListeOffresTab extends StatefulWidget {
  const _ListeOffresTab();

  @override
  State<_ListeOffresTab> createState() => _ListeOffresTabState();
}

class _ListeOffresTabState extends State<_ListeOffresTab> {
  List<TypeAbonnement>? _offres;
  Object? _erreur;
  bool _chargement = true;
  String? _essaiEnCoursPourOffreId;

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
      final reponse = await ApiService.instance.get('/types-abonnement');
      final donnees = (reponse['donnees'] as List? ?? []);
      if (!mounted) return;
      setState(() {
        _offres = donnees.map((e) => TypeAbonnement.fromJson(e as Map<String, dynamic>)).toList();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) {
      return const Center(child: CircularProgressIndicator());
    }

    return RefreshIndicator(
      onRefresh: _charger,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErreurBanniere(erreur: _erreur),
          if (_offres == null || _offres!.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 48),
              child: Center(child: Text("Aucune offre disponible pour l'instant.")),
            )
          else
            ..._offres!.map(_carteOffre),
        ],
      ),
    );
  }

  /// UC-25 — Activer la période d'essai gratuite directement depuis la liste
  /// des offres (jusqu'ici, seul le badge « Nj offerts » existait, sans action
  /// possible). Crée directement un Abonnement en statut Essai via
  /// POST /v1/abonnements/:id/essai (le serveur ne se sert pas du paramètre
  /// :id pour cette route — seul le corps {beneficiaireId, typeAbonnementId}
  /// compte — on y transmet malgré tout l'id de l'offre par cohérence avec les
  /// autres appels du même style).
  Future<void> _activerEssaiGratuit(TypeAbonnement offre) async {
    final beneficiaireId = context.read<SessionProvider>().utilisateurId;
    if (beneficiaireId == null) return;

    setState(() => _essaiEnCoursPourOffreId = offre.id);
    try {
      await ApiService.instance.post('/abonnements/${offre.id}/essai', corps: {
        'beneficiaireId': beneficiaireId,
        'typeAbonnementId': offre.id,
      });
      if (!mounted) return;
      await showDialog(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Essai gratuit activé'),
          content: Text(
            'Votre essai gratuit de ${offre.essaiGratuitJours} jour(s) pour « ${offre.nom} » '
            'est actif. Retrouvez-le dans l\'onglet « Abonnement ».',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('OK')),
          ],
        ),
      );
    } catch (e) {
      if (!mounted) return;
      afficherErreurSnackBar(context, e);
    } finally {
      if (mounted) setState(() => _essaiEnCoursPourOffreId = null);
    }
  }

  Widget _carteOffre(TypeAbonnement offre) {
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
                    offre.nom,
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppTheme.bleuMarine),
                  ),
                ),
                if (offre.essaiGratuitJours != null)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppTheme.orAccent.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '${offre.essaiGratuitJours}j offerts',
                      style: const TextStyle(fontSize: 12, color: AppTheme.orAccent, fontWeight: FontWeight.bold),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            Text(offre.description, style: const TextStyle(color: Colors.black87)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: offre.avantages
                  .map((a) => Chip(
                        label: Text(a, style: const TextStyle(fontSize: 12)),
                        visualDensity: VisualDensity.compact,
                        materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ))
                  .toList(),
            ),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '${offre.prix.toStringAsFixed(2)} ${offre.devise} / ${offre.duree.toLowerCase()}',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(minimumSize: const Size(120, 40)),
                  onPressed: () {
                    Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => SouscriptionScreen(offre: offre)),
                    );
                  },
                  child: const Text('Choisir'),
                ),
              ],
            ),
            if (offre.essaiGratuitJours != null) ...[
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  icon: _essaiEnCoursPourOffreId == offre.id
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.card_giftcard, size: 18),
                  label: const Text('Activer mon essai gratuit'),
                  style: OutlinedButton.styleFrom(foregroundColor: AppTheme.orAccent),
                  onPressed: _essaiEnCoursPourOffreId != null ? null : () => _activerEssaiGratuit(offre),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}