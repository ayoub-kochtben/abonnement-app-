import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/session_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/app_logo.dart';

/// Écran de création de compte "Abonex", dans la continuité visuelle de
/// l'écran de connexion (même en-tête incurvé, mêmes champs arrondis, même
/// bouton en dégradé). Remplace l'ancienne boîte de dialogue d'inscription :
/// un Bénéficiaire est créé directement par POST /v1/auth/register (aucun
/// autre endpoint n'en crée, cf. auth.routes.ts) ; un Gestionnaire doit déjà
/// exister (créé par un Administrateur — UC-05 — ou via une candidature
/// acceptée — UC-11) : son identifiant doit être fourni pour poser un mot
/// de passe dessus.
class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final _nomController = TextEditingController();
  final _emailController = TextEditingController();
  final _motDePasseController = TextEditingController();
  final _confirmationController = TextEditingController();
  final _gestionnaireIdController = TextEditingController();
  ProfilUtilisateur _profil = ProfilUtilisateur.beneficiaire;
  bool _motDePasseVisible = false;
  bool _enCours = false;
  String? _erreur;

  @override
  void dispose() {
    _nomController.dispose();
    _emailController.dispose();
    _motDePasseController.dispose();
    _confirmationController.dispose();
    _gestionnaireIdController.dispose();
    super.dispose();
  }

  bool get _champsValides =>
      _nomController.text.trim().isNotEmpty &&
      _emailController.text.trim().isNotEmpty &&
      _motDePasseController.text.length >= 8 &&
      _motDePasseController.text == _confirmationController.text &&
      (_profil == ProfilUtilisateur.beneficiaire || _gestionnaireIdController.text.trim().isNotEmpty);

  Future<void> _creerLeCompte() async {
    if (_motDePasseController.text.length < 8) {
      setState(() => _erreur = 'Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (_motDePasseController.text != _confirmationController.text) {
      setState(() => _erreur = 'Les deux mots de passe ne correspondent pas.');
      return;
    }

    setState(() {
      _enCours = true;
      _erreur = null;
    });
    try {
      final role = _profil == ProfilUtilisateur.gestionnaire ? 'Gestionnaire' : 'Beneficiaire';
      await ApiService.instance.post('/auth/register', corps: {
        'name': _nomController.text.trim(),
        'email': _emailController.text.trim(),
        'password': _motDePasseController.text,
        'role': role,
        if (role == 'Gestionnaire') 'gestionnaireId': _gestionnaireIdController.text.trim(),
      });
      if (!mounted) return;
      Navigator.of(context).pop(true);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Compte créé. Vous pouvez maintenant vous connecter.')),
      );
    } on ApiException catch (e) {
      setState(() => _erreur = e.message);
    } catch (e) {
      setState(() => _erreur = 'Inscription impossible. Vérifiez votre connexion réseau.');
    } finally {
      if (mounted) setState(() => _enCours = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Stack(
              children: [
                ClipPath(
                  clipper: _VagueClipperInscription(),
                  child: Container(
                    width: double.infinity,
                    padding: EdgeInsets.fromLTRB(24, MediaQuery.of(context).padding.top + 20, 24, 50),
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        colors: AppTheme.degradeMarque,
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: Column(
                      children: const [
                        SizedBox(height: 8),
                        AbonexLogo(size: 58, radius: 16),
                        SizedBox(height: 14),
                        AbonexBrandMark(afficherLogo: false, fontSize: 22),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  top: MediaQuery.of(context).padding.top + 8,
                  left: 8,
                  child: IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.arrow_back, color: Colors.white),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 28, 24, 28),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Créer un compte',
                      style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppTheme.bleuMarine),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Rejoignez Abonex pour gérer votre abonnement',
                      style: TextStyle(fontSize: 14, color: AppTheme.texteSecondaire, fontWeight: FontWeight.w500),
                    ),
                    const SizedBox(height: 22),
                    SegmentedButton<ProfilUtilisateur>(
                      segments: const [
                        ButtonSegment(
                          value: ProfilUtilisateur.beneficiaire,
                          label: Text('Bénéficiaire'),
                          icon: Icon(Icons.person_outline, size: 18),
                        ),
                        ButtonSegment(
                          value: ProfilUtilisateur.gestionnaire,
                          label: Text('Gestionnaire'),
                          icon: Icon(Icons.badge_outlined, size: 18),
                        ),
                      ],
                      selected: {_profil},
                      onSelectionChanged: (s) => setState(() => _profil = s.first),
                    ),
                    const SizedBox(height: 18),
                    TextField(
                      controller: _nomController,
                      decoration: const InputDecoration(
                        hintText: 'Nom complet',
                        prefixIcon: Icon(Icons.person_outline, color: AppTheme.texteTertiaire),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(
                        hintText: 'Adresse e-mail',
                        prefixIcon: Icon(Icons.mail_outline, color: AppTheme.texteTertiaire),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _motDePasseController,
                      obscureText: !_motDePasseVisible,
                      decoration: InputDecoration(
                        hintText: 'Mot de passe (8 caractères min.)',
                        prefixIcon: const Icon(Icons.lock_outline, color: AppTheme.texteTertiaire),
                        suffixIcon: IconButton(
                          icon: Icon(
                            _motDePasseVisible ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                            color: AppTheme.texteTertiaire,
                          ),
                          onPressed: () => setState(() => _motDePasseVisible = !_motDePasseVisible),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _confirmationController,
                      obscureText: !_motDePasseVisible,
                      decoration: const InputDecoration(
                        hintText: 'Confirmer le mot de passe',
                        prefixIcon: Icon(Icons.lock_outline, color: AppTheme.texteTertiaire),
                      ),
                    ),
                    if (_profil == ProfilUtilisateur.gestionnaire) ...[
                      const SizedBox(height: 14),
                      TextField(
                        controller: _gestionnaireIdController,
                        decoration: const InputDecoration(
                          hintText: 'Identifiant gestionnaire',
                          helperText: 'Fourni par votre superviseur ou administrateur',
                          prefixIcon: Icon(Icons.badge_outlined, color: AppTheme.texteTertiaire),
                        ),
                      ),
                    ],
                    if (_erreur != null) ...[
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        decoration: BoxDecoration(
                          color: AppTheme.rougeFonce.withOpacity(0.08),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(_erreur!,
                            style: const TextStyle(color: AppTheme.rougeFonce, fontSize: 12.5, fontWeight: FontWeight.w600)),
                      ),
                    ],
                    const SizedBox(height: 24),
                    _BoutonDegradeInscription(
                      enCours: _enCours,
                      actif: _champsValides,
                      texte: 'Créer mon compte',
                      onPressed: _creerLeCompte,
                    ),
                    const SizedBox(height: 22),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text('Déjà un compte ? ',
                            style: TextStyle(fontSize: 13.5, color: AppTheme.texteSecondaire)),
                        GestureDetector(
                          onTap: () => Navigator.of(context).pop(),
                          child: const Text(
                            'Se connecter',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppTheme.rouge),
                          ),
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
    );
  }
}

class _VagueClipperInscription extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final path = Path()
      ..lineTo(0, size.height - 34)
      ..quadraticBezierTo(size.width * 0.3, size.height, size.width * 0.58, size.height - 16)
      ..quadraticBezierTo(size.width * 0.82, size.height - 32, size.width, size.height - 4)
      ..lineTo(size.width, 0)
      ..close();
    return path;
  }

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

class _BoutonDegradeInscription extends StatelessWidget {
  final bool enCours;
  final bool actif;
  final String texte;
  final VoidCallback onPressed;
  const _BoutonDegradeInscription({
    required this.enCours,
    required this.actif,
    required this.texte,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    final desactive = enCours || !actif;
    return Opacity(
      opacity: desactive ? 0.55 : 1,
      child: Container(
        height: 54,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(27),
          gradient: const LinearGradient(
            colors: AppTheme.degradeBouton,
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
          ),
          boxShadow: [
            BoxShadow(
              color: AppTheme.rouge.withOpacity(0.35),
              blurRadius: 16,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(27),
            onTap: desactive ? null : onPressed,
            child: Center(
              child: enCours
                  ? const SizedBox(
                      height: 22,
                      width: 22,
                      child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white),
                    )
                  : Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(texte,
                            style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800)),
                        const SizedBox(width: 10),
                        const Icon(Icons.arrow_forward, color: Colors.white, size: 19),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}
