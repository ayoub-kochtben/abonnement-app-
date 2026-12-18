import 'package:flutter/material.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// Onglet « Fidélité » (cf. PARTIE E du NEXT_STEPS.md). Contenu embarqué dans le
/// shell `OffresScreen` (pas de Scaffold/AppBar propre).
/// GET /v1/fidelite/mon-solde, génération et saisie de code de parrainage,
/// conversion de points (UC-27/28/29).
class FideliteScreen extends StatefulWidget {
  const FideliteScreen({super.key});

  @override
  State<FideliteScreen> createState() => _FideliteScreenState();
}

class _FideliteScreenState extends State<FideliteScreen> {
  Map<String, dynamic>? _solde;
  Object? _erreur;
  bool _chargement = true;
  bool _actionEnCours = false;
  final _codeSaisiController = TextEditingController();
  final _pointsAConvertirController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _charger();
  }

  @override
  void dispose() {
    _codeSaisiController.dispose();
    _pointsAConvertirController.dispose();
    super.dispose();
  }

  Future<void> _charger() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      final solde = await ApiService.instance.get('/fidelite/mon-solde');
      if (!mounted) return;
      setState(() => _solde = solde as Map<String, dynamic>);
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _genererCode() async {
    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      await ApiService.instance.post('/fidelite/parrainage/code');
      await _charger();
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  Future<void> _utiliserCode() async {
    final code = _codeSaisiController.text.trim();
    if (code.isEmpty) return;
    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      await ApiService.instance.post('/fidelite/parrainage/utiliser', corps: {'code': code});
      _codeSaisiController.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Code de parrainage appliqué avec succès.')),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  Future<void> _convertirPoints() async {
    final points = int.tryParse(_pointsAConvertirController.text.trim());
    if (points == null || points <= 0) return;
    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      await ApiService.instance.post('/fidelite/points/convertir', corps: {'points': points});
      _pointsAConvertirController.clear();
      await _charger();
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) return const Center(child: CircularProgressIndicator());

    final solde = _solde?['solde'] ?? 0;
    final palier = _solde?['palierActuel'] ?? 'Standard';
    final code = _solde?['codeParrainage'] as String?;

    // Correction (crash observé à l'ouverture du clavier sur « Convertir des points ») :
    // « BoxConstraints forces an infinite width » sur l'ElevatedButton de la Row
    // TextField(Expanded)+Bouton. Les deux Row de cet écran enveloppent pourtant déjà
    // correctement leur TextField dans un Expanded ; la largeur infinie vient donc d'un
    // ancêtre (probablement lié à l'animation d'insets du clavier pendant que cet écran est
    // maintenu monté dans l'IndexedStack du shell `OffresScreen`), pas d'une erreur de
    // structure locale. On verrouille explicitement la largeur disponible ici avec
    // `MediaQuery`, ce qui empêche toute contrainte infinie de redescendre jusqu'à la Row,
    // quelle que soit la cause en amont.
    final largeurEcran = MediaQuery.of(context).size.width;
    return RefreshIndicator(
      onRefresh: _charger,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: largeurEcran),
        child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ErreurBanniere(erreur: _erreur),
          Card(
            color: AppTheme.bleuMarine,
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Solde de points', style: TextStyle(color: Colors.white70)),
                  const SizedBox(height: 4),
                  Text('$solde pts', style: const TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 4),
                  Text('Palier : $palier', style: const TextStyle(color: AppTheme.orAccent, fontWeight: FontWeight.bold)),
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
                  const Text('Convertir des points', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _pointsAConvertirController,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Nombre de points'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      ElevatedButton(
                        onPressed: _actionEnCours ? null : _convertirPoints,
                        child: const Text('Convertir'),
                      ),
                    ],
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
                  const Text('Mon code de parrainage', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  if (code != null)
                    Row(
                      children: [
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: AppTheme.fondClair,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.grey.shade300),
                            ),
                            child: Text(code, style: const TextStyle(fontWeight: FontWeight.bold, letterSpacing: 2)),
                          ),
                        ),
                      ],
                    )
                  else
                    ElevatedButton(
                      onPressed: _actionEnCours ? null : _genererCode,
                      child: const Text('Générer mon code'),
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
                  const Text("J'ai un code de parrainage", style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _codeSaisiController,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(labelText: 'Code reçu'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      ElevatedButton(
                        onPressed: _actionEnCours ? null : _utiliserCode,
                        child: const Text('Utiliser'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
        ),
        ),
      ),
    );
  }
}