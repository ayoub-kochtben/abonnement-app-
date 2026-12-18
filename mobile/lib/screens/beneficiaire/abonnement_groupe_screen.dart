import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/abonnement_groupe.dart';
import '../../models/type_abonnement.dart';
import '../../services/api_service.dart';
import '../../services/session_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// Onglet « Groupe » (UC-31). Contenu embarqué dans le shell `OffresScreen`
/// (pas de Scaffold/AppBar propre), même convention que `FideliteScreen`.
///
/// NB : le contenu racine utilise `ListView` (et non `SingleChildScrollView`
/// + `Column`), comme tous les autres onglets du shell `OffresScreen`. Un
/// `SingleChildScrollView`/`Column` ici cassait le layout des `ElevatedButton`
/// placés dans les `Row` (« BoxConstraints forces an infinite width »,
/// l'écran restant alors entièrement blanc).
class AbonnementGroupeScreen extends StatefulWidget {
  const AbonnementGroupeScreen({super.key});

  @override
  State<AbonnementGroupeScreen> createState() => _AbonnementGroupeScreenState();
}

class _AbonnementGroupeScreenState extends State<AbonnementGroupeScreen> {
  List<TypeAbonnement>? _offres;
  TypeAbonnement? _offreChoisie;
  AbonnementGroupe? _groupe;
  Object? _erreur;
  bool _chargement = true;
  bool _actionEnCours = false;

  final _nbPlacesController = TextEditingController(text: '4');
  final _idGroupeController = TextEditingController();
  final _beneficiaireSecondaireController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _charger();
  }

  @override
  void dispose() {
    _nbPlacesController.dispose();
    _idGroupeController.dispose();
    _beneficiaireSecondaireController.dispose();
    super.dispose();
  }

  Future<void> _charger() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      final reponse = await ApiService.instance.get('/types-abonnement');
      final donnees = (reponse['donnees'] as List? ?? []);
      final offres = donnees.map((e) => TypeAbonnement.fromJson(e as Map<String, dynamic>)).toList();
      if (!mounted) return;
      setState(() {
        _offres = offres;
        _offreChoisie ??= offres.isNotEmpty ? offres.first : null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  Future<void> _creerGroupe() async {
    final payeurPrincipalId = context.read<SessionProvider>().utilisateurId;
    final offre = _offreChoisie;
    final nbPlaces = int.tryParse(_nbPlacesController.text.trim());
    if (payeurPrincipalId == null || offre == null || nbPlaces == null || nbPlaces < 1) return;

    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      final reponse = await ApiService.instance.post('/abonnements-groupes', corps: {
        'payeurPrincipalId': payeurPrincipalId,
        'typeAbonnementId': offre.id,
        'nbPlaces': nbPlaces,
      });
      if (!mounted) return;
      setState(() {
        _groupe = AbonnementGroupe.fromJson({...reponse as Map<String, dynamic>, 'membres': []});
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  Future<void> _rejoindreGroupeExistant() async {
    final idGroupe = _idGroupeController.text.trim();
    if (idGroupe.isEmpty) return;
    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      final reponse = await ApiService.instance.get('/abonnements-groupes/$idGroupe');
      if (!mounted) return;
      setState(() => _groupe = AbonnementGroupe.fromJson(reponse as Map<String, dynamic>));
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _actionEnCours = false);
    }
  }

  Future<void> _rafraichirGroupe() async {
    final groupe = _groupe;
    if (groupe == null) return;
    try {
      final reponse = await ApiService.instance.get('/abonnements-groupes/${groupe.id}');
      if (!mounted) return;
      setState(() => _groupe = AbonnementGroupe.fromJson(reponse as Map<String, dynamic>));
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    }
  }

  Future<void> _ajouterMembre() async {
    final groupe = _groupe;
    final beneficiaireSecondaireId = _beneficiaireSecondaireController.text.trim();
    if (groupe == null || beneficiaireSecondaireId.isEmpty) return;

    setState(() {
      _actionEnCours = true;
      _erreur = null;
    });
    try {
      await ApiService.instance.post('/abonnements-groupes/${groupe.id}/membres', corps: {
        'beneficiaireSecondaireId': beneficiaireSecondaireId,
      });
      _beneficiaireSecondaireController.clear();
      await _rafraichirGroupe();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Membre ajouté au groupe.')),
      );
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

    return RefreshIndicator(
      onRefresh: _groupe != null ? _rafraichirGroupe : _charger,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErreurBanniere(erreur: _erreur),
          if (_groupe == null) ..._blocsCreationOuRattachement() else _blocGroupe(_groupe!),
        ],
      ),
    );
  }

  List<Widget> _blocsCreationOuRattachement() {
    return [
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Créer un abonnement groupé', style: TextStyle(fontWeight: FontWeight.bold)),
              const SizedBox(height: 4),
              const Text(
                "Vous devenez le payeur principal ; vous pourrez ensuite y rattacher d'autres bénéficiaires.",
                style: TextStyle(color: Colors.black54, fontSize: 13),
              ),
              const SizedBox(height: 12),
              if (_offres == null || _offres!.isEmpty)
                const Text("Aucune offre disponible pour créer un groupe pour l'instant.")
              else
                DropdownButtonFormField<TypeAbonnement>(
                  value: _offreChoisie,
                  decoration: const InputDecoration(labelText: "Type d'abonnement"),
                  items: _offres!
                      .map((o) => DropdownMenuItem(value: o, child: Text(o.nom)))
                      .toList(),
                  onChanged: (o) => setState(() => _offreChoisie = o),
                ),
              const SizedBox(height: 12),
              TextField(
                controller: _nbPlacesController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Nombre de places'),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: (_actionEnCours || _offreChoisie == null) ? null : _creerGroupe,
                  child: const Text('Créer le groupe'),
                ),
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
              const Text("J'ai déjà un identifiant de groupe", style: TextStyle(fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _idGroupeController,
                      decoration: const InputDecoration(labelText: 'Identifiant du groupe'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  ElevatedButton(
                    onPressed: _actionEnCours ? null : _rejoindreGroupeExistant,
                    child: const Text('Ouvrir'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    ];
  }

  Widget _blocGroupe(AbonnementGroupe groupe) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Card(
          color: AppTheme.bleuMarine,
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Abonnement groupé', style: TextStyle(color: Colors.white70)),
                const SizedBox(height: 4),
                Text(
                  '${groupe.membres.length} / ${groupe.nbPlaces} places utilisées',
                  style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                SelectableText(
                  'Identifiant : ${groupe.id}',
                  style: const TextStyle(color: AppTheme.orAccent, fontWeight: FontWeight.bold, fontSize: 12),
                ),
                if (groupe.estComplet) ...[
                  const SizedBox(height: 8),
                  const Text('Groupe complet.', style: TextStyle(color: Colors.white)),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        if (!groupe.estComplet)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Ajouter un membre', style: TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _beneficiaireSecondaireController,
                          decoration: const InputDecoration(labelText: 'Identifiant du bénéficiaire'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      ElevatedButton(
                        onPressed: _actionEnCours ? null : _ajouterMembre,
                        child: const Text('Ajouter'),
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
                const Text('Membres', style: TextStyle(fontWeight: FontWeight.bold)),
                const SizedBox(height: 8),
                if (groupe.membres.isEmpty)
                  const Text('Aucun membre pour le moment.', style: TextStyle(color: Colors.black54))
                else
                  ...groupe.membres.map(
                    (m) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(Icons.person_outline, color: AppTheme.bleuMarine),
                      title: Text(m.beneficiaireSecondaireId),
                      subtitle: Text('Ajouté le ${m.dateAjout.toLocal()}'.split('.').first),
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        TextButton(
          onPressed: () => setState(() => _groupe = null),
          child: const Text('Créer ou ouvrir un autre groupe'),
        ),
      ],
    );
  }
}