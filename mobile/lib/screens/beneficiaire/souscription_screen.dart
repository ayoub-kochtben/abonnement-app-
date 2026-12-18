import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/type_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// UC-14/UC-15/UC-16 — Souscrire une demande d'abonnement puis choisir le mode de
/// paiement (cf. PARTIE E du NEXT_STEPS.md) :
/// - POST /v1/demandes-abonnement, affiche le montant final (après promotion) ;
/// - « Payer en ligne maintenant » → POST .../paiement-enligne avec en-tête
///   Idempotency-Key ;
/// - « Payer chez mon gestionnaire » → laisse la demande en attente (encaissement
///   hors-ligne réalisé plus tard par le gestionnaire, cf. encaissement_screen.dart).
class SouscriptionScreen extends StatefulWidget {
  final TypeAbonnement offre;
  const SouscriptionScreen({super.key, required this.offre});

  @override
  State<SouscriptionScreen> createState() => _SouscriptionScreenState();
}

class _SouscriptionScreenState extends State<SouscriptionScreen> {
  bool _creationEnCours = true;
  bool _actionEnCours = false;
  Object? _erreur;
  Map<String, dynamic>? _demande;

  @override
  void initState() {
    super.initState();
    _creerDemande();
  }

  Future<void> _creerDemande() async {
    setState(() {
      _creationEnCours = true;
      _erreur = null;
    });
    try {
      final beneficiaireId = context.read<SessionProvider>().utilisateurId!;
      final demande = await ApiService.instance.post('/demandes-abonnement', corps: {
        'beneficiaireId': beneficiaireId,
        'typeAbonnementId': widget.offre.id,
      });
      setState(() => _demande = demande as Map<String, dynamic>);
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _creationEnCours = false);
    }
  }

  String _cleIdempotence() {
    final alea = Random().nextInt(1 << 32);
    return 'mobile-${DateTime.now().millisecondsSinceEpoch}-$alea';
  }

  Future<void> _payerEnLigne() async {
    if (_demande == null) return;
    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      await ApiService.instance.post(
        '/demandes-abonnement/${_demande!['id']}/paiement-enligne',
        corps: {'methode': 'CarteBancaire'},
        entetesSupplementaires: {'Idempotency-Key': _cleIdempotence()},
      );
      if (!mounted) return;
      await showDialog(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Paiement confirmé'),
          content: const Text('Votre abonnement est maintenant actif.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  void _payerChezGestionnaire() {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Demande enregistrée'),
        content: const Text(
          'Votre demande reste en attente de paiement. Votre gestionnaire de terrain '
          'procédera à l\'encaissement lors de son passage.',
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(context).pop();
              Navigator.of(context).pop(true);
            },
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Souscription')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: _creationEnCours
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                children: [
                  ErreurBanniere(erreur: _erreur),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(widget.offre.nom,
                              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                          const SizedBox(height: 8),
                          Text(widget.offre.description),
                          const Divider(height: 32),
                          if (_demande != null) ...[
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text('Montant final', style: TextStyle(fontSize: 16)),
                                Text(
                                  '${_demande!['montantFinal']} ${widget.offre.devise}',
                                  style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Demande créée, en attente de paiement (expire sous 48h).',
                              style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  if (_demande != null) ...[
                    ElevatedButton.icon(
                      icon: const Icon(Icons.credit_card),
                      label: const Text('Payer en ligne maintenant'),
                      onPressed: _actionEnCours ? null : _payerEnLigne,
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.handshake_outlined),
                      label: const Text('Payer chez mon gestionnaire'),
                      onPressed: _actionEnCours ? null : _payerChezGestionnaire,
                      style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                    ),
                  ],
                  if (_actionEnCours) const Padding(
                    padding: EdgeInsets.only(top: 16),
                    child: Center(child: CircularProgressIndicator()),
                  ),
                ],
              ),
      ),
    );
  }
}
