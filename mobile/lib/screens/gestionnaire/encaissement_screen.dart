import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:provider/provider.dart';
import '../../models/demande_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// UC-16 — Encaisser un paiement hors-ligne sur le terrain (cf. PARTIE E du
/// NEXT_STEPS.md). Formulaire montant/méthode, géolocalisation automatique via
/// `geolocator`, appel à POST .../paiement-horsligne, affichage du reçu
/// numérique retourné.
class EncaissementScreen extends StatefulWidget {
  final DemandeAbonnement demande;
  const EncaissementScreen({super.key, required this.demande});

  @override
  State<EncaissementScreen> createState() => _EncaissementScreenState();
}

class _EncaissementScreenState extends State<EncaissementScreen> {
  final _montantController = TextEditingController();
  String _methode = 'Especes';
  bool _enCours = false;
  Object? _erreur;
  String? _recuNumerique;
  Position? _position;
  bool _localisationEnCours = true;
  String? _erreurLocalisation;

  static const _methodes = ['Especes', 'CarteBancaire', 'Cheque', 'Virement'];

  @override
  void initState() {
    super.initState();
    _montantController.text = widget.demande.montantFinal.toStringAsFixed(2);
    _obtenirPosition();
  }

  @override
  void dispose() {
    _montantController.dispose();
    super.dispose();
  }

  Future<void> _obtenirPosition() async {
    setState(() {
      _localisationEnCours = true;
      _erreurLocalisation = null;
    });
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        throw Exception('Les services de localisation sont désactivés.');
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) {
        throw Exception("Permission de localisation refusée. Autorisez-la pour continuer.");
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      setState(() => _position = position);
    } catch (e) {
      setState(() => _erreurLocalisation = e.toString());
    } finally {
      if (mounted) setState(() => _localisationEnCours = false);
    }
  }

  Future<void> _encaisser() async {
    final montant = double.tryParse(_montantController.text.replaceAll(',', '.'));
    if (montant == null || montant <= 0) {
      setState(() => _erreur = Exception('Montant invalide.'));
      return;
    }
    if (_position == null) {
      setState(() => _erreur = Exception('Géolocalisation requise avant encaissement.'));
      return;
    }

    setState(() {
      _enCours = true;
      _erreur = null;
    });
    try {
      final gestionnaireId = context.read<SessionProvider>().utilisateurId!;
      final paiement = await ApiService.instance.post(
        '/demandes-abonnement/${widget.demande.id}/paiement-horsligne',
        corps: {
          'montant': montant,
          'methode': _methode,
          'gestionnaireEncaisseurId': gestionnaireId,
          'geolocalisationLat': _position!.latitude,
          'geolocalisationLng': _position!.longitude,
        },
      );
      setState(() => _recuNumerique = paiement['recuNumeriqueRef'] as String?);
    } catch (e) {
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _enCours = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Encaissement hors-ligne')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: _recuNumerique != null ? _vueRecu() : _vueFormulaire(),
      ),
    );
  }

  Widget _vueRecu() {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        const Icon(Icons.check_circle, color: Colors.green, size: 72),
        const SizedBox(height: 16),
        const Text('Encaissement enregistré', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        const Text('En attente de confirmation / réconciliation.', textAlign: TextAlign.center),
        const SizedBox(height: 24),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppTheme.fondClair,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.grey.shade300),
          ),
          child: Column(
            children: [
              const Text('Référence du reçu numérique', style: TextStyle(color: Colors.grey)),
              const SizedBox(height: 4),
              SelectableText(
                _recuNumerique ?? '',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                textAlign: TextAlign.center,
              ),
            ],
          ),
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
                Text('Demande #${widget.demande.id.substring(0, 8)}',
                    style: const TextStyle(fontWeight: FontWeight.bold, color: AppTheme.bleuMarine)),
                const SizedBox(height: 12),
                TextField(
                  controller: _montantController,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'Montant encaissé'),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: _methode,
                  decoration: const InputDecoration(labelText: 'Méthode de paiement'),
                  items: _methodes.map((m) => DropdownMenuItem(value: m, child: Text(m))).toList(),
                  onChanged: (v) => setState(() => _methode = v ?? _methode),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Icon(
                  _position != null ? Icons.location_on : Icons.location_searching,
                  color: _position != null ? Colors.green : Colors.grey,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _localisationEnCours
                      ? const Text('Localisation en cours…')
                      : _position != null
                          ? Text('Position relevée (${_position!.latitude.toStringAsFixed(4)}, '
                              '${_position!.longitude.toStringAsFixed(4)})')
                          : Text(_erreurLocalisation ?? 'Position non disponible', style: const TextStyle(color: Colors.red)),
                ),
                if (!_localisationEnCours && _position == null)
                  TextButton(onPressed: _obtenirPosition, child: const Text('Réessayer')),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        ElevatedButton.icon(
          icon: const Icon(Icons.payments),
          label: const Text("Confirmer l'encaissement"),
          onPressed: _enCours ? null : _encaisser,
        ),
        if (_enCours) const Padding(
          padding: EdgeInsets.only(top: 16),
          child: Center(child: CircularProgressIndicator()),
        ),
      ],
      ),
    );
  }
}
