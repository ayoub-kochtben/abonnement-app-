import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/demande_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';
import '../../widgets/app_logo.dart';
import '../login_screen.dart';
import 'candidatures_screen.dart';
import 'encaissement_screen.dart';
import 'mentorat_screen.dart';

/// Écran d'accueil du profil Gestionnaire (cf. PARTIE E du NEXT_STEPS.md). Sert aussi de
/// shell avec `NavigationBar` (Portefeuille / Candidatures / Mon mentorat), même
/// convention que `OffresScreen` côté Bénéficiaire (Phase 2).
class PortefeuilleScreen extends StatefulWidget {
  const PortefeuilleScreen({super.key});

  @override
  State<PortefeuilleScreen> createState() => _PortefeuilleScreenState();
}

class _PortefeuilleScreenState extends State<PortefeuilleScreen> {
  int _ongletCourant = 0;

  static const _titres = ['Mon portefeuille', 'Candidatures', 'Mon mentorat'];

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
      const _PortefeuilleTab(),
      const CandidaturesScreen(),
      const MentoratScreen(),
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
          IconButton(icon: const Icon(Icons.logout), tooltip: 'Se déconnecter', onPressed: _deconnecter),
        ],
      ),
      body: IndexedStack(index: _ongletCourant, children: onglets),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _ongletCourant,
        onDestinationSelected: (index) => setState(() => _ongletCourant = index),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), label: 'Portefeuille'),
          NavigationDestination(icon: Icon(Icons.assignment_ind_outlined), label: 'Candidatures'),
          NavigationDestination(icon: Icon(Icons.school_outlined), label: 'Mentorat'),
        ],
      ),
    );
  }
}

class _PortefeuilleTab extends StatefulWidget {
  const _PortefeuilleTab();

  @override
  State<_PortefeuilleTab> createState() => _PortefeuilleTabState();
}

class _PortefeuilleTabState extends State<_PortefeuilleTab> {
  List<DemandeAbonnement>? _demandes;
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
      final reponse = await ApiService.instance.get('/gestionnaires/mon-portefeuille');
      // Corrigé (Phase 2) : cet endpoint renvoie désormais { donnees, pagination }, comme
      // /types-abonnement et /notifications (cf. NEXT_STEPS.md, pagination PARTIE C) — il ne
      // renvoyait plus un tableau brut depuis cette correction côté backend.
      final donnees = (reponse['donnees'] as List? ?? []);
      final demandes = donnees.map((e) => DemandeAbonnement.fromJson(e as Map<String, dynamic>)).toList();
      setState(() => _demandes = demandes);
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Color _couleurStatut(String statut) {
    switch (statut) {
      case 'Validee':
        return Colors.green;
      case 'EnAttentePaiement':
        return AppTheme.orAccent;
      case 'Expiree':
        return Colors.red;
      default:
        return Colors.grey;
    }
  }

  String _libelleStatut(String statut) {
    switch (statut) {
      case 'Validee':
        return 'Validée';
      case 'EnAttentePaiement':
        return 'En attente de paiement';
      case 'Expiree':
        return 'Expirée';
      default:
        return statut;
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
          if (_demandes == null || _demandes!.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 48),
              child: Center(child: Text('Aucune demande rattachée pour le moment.')),
            )
          else
            ..._demandes!.map(_carteDemande),
        ],
      ),
    );
  }

  Widget _carteDemande(DemandeAbonnement demande) {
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
                    'Demande #${demande.id.substring(0, 8)}',
                    style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _couleurStatut(demande.statut).withOpacity(0.15),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _libelleStatut(demande.statut),
                    style: TextStyle(color: _couleurStatut(demande.statut), fontWeight: FontWeight.bold, fontSize: 12),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text('Montant : ${demande.montantFinal.toStringAsFixed(2)}'),
            if (demande.statut == 'EnAttentePaiement') ...[
              const SizedBox(height: 12),
              ElevatedButton.icon(
                icon: const Icon(Icons.payments_outlined),
                label: const Text('Encaisser'),
                onPressed: () async {
                  final resultat = await Navigator.of(context).push<bool>(
                    MaterialPageRoute(builder: (_) => EncaissementScreen(demande: demande)),
                  );
                  if (resultat == true) _charger();
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}
