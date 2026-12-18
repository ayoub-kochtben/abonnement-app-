import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/api_service.dart';
import '../services/session_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/app_logo.dart';
import 'beneficiaire/offres_screen.dart';
import 'gestionnaire/portefeuille_screen.dart';
import 'signup_screen.dart';

/// Écran de connexion "Abonex" — en-tête bleu marine en dégradé avec bord
/// incurvé, monogramme de marque, puis carte de connexion blanche avec
/// champs e-mail / mot de passe, case "Se souvenir de moi", lien "Mot de
/// passe oublié ?", bouton d'action en dégradé bleu et bouton "Continuer
/// avec Google". Le choix de profil (Bénéficiaire / Gestionnaire) n'est
/// plus demandé ici : il est déterminé côté serveur à partir du rôle
/// renvoyé par /auth/login (cf. _seConnecter), comme avant ce remaniement
/// visuel.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController();
  final _motDePasseController = TextEditingController();
  bool _enCours = false;
  bool _motDePasseVisible = false;
  bool _seSouvenir = true;
  String? _erreur;

  @override
  void initState() {
    super.initState();
    _emailController.addListener(() => setState(() {}));
    _motDePasseController.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _emailController.dispose();
    _motDePasseController.dispose();
    super.dispose();
  }

  bool get _champsValides =>
      _emailController.text.trim().isNotEmpty && _motDePasseController.text.isNotEmpty;

  Future<void> _seConnecter() async {
    // Garde-fou : aucune connexion n'est déclenchée si l'un des deux champs
    // est vide. Le bouton est de toute façon désactivé dans ce cas (voir
    // `build`), mais on revérifie ici pour ne jamais dépendre uniquement de
    // l'état du bouton.
    if (!_champsValides) {
      setState(() => _erreur = 'Veuillez saisir votre e-mail et votre mot de passe.');
      return;
    }

    setState(() {
      _enCours = true;
      _erreur = null;
    });

    try {
      // POST /v1/auth/login (cf. backend/src/modules/auth.routes.ts) vérifie
      // réellement le mot de passe côté serveur (hash scrypt), pour les 4 acteurs.
      final reponse = await ApiService.instance.post('/auth/login', corps: {
        'email': _emailController.text.trim(),
        'password': _motDePasseController.text,
      });
      final jeton = reponse['token'] as String;
      final role = reponse['role'] as String;

      if (role != 'Beneficiaire' && role != 'Gestionnaire') {
        setState(() => _erreur =
            'Ce compte ($role) n\'est pas un compte Bénéficiaire ou Gestionnaire. '
            'Utilisez le back-office web pour vous connecter avec ce profil.');
        return;
      }

      final acteurId = reponse['acteurId'] as String;
      final profilConnecte =
          role == 'Gestionnaire' ? ProfilUtilisateur.gestionnaire : ProfilUtilisateur.beneficiaire;

      final session = context.read<SessionProvider>();
      await session.connecter(
        jeton: jeton,
        id: acteurId,
        profilChoisi: profilConnecte,
      );

      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => profilConnecte == ProfilUtilisateur.beneficiaire
              ? const OffresScreen()
              : const PortefeuilleScreen(),
        ),
      );
    } on ApiException catch (e) {
      setState(() => _erreur = e.code == 'IDENTIFIANTS_INVALIDES'
          ? 'E-mail ou mot de passe incorrect.'
          : 'Connexion impossible. Vérifiez vos identifiants.');
    } catch (e) {
      setState(() => _erreur = 'Connexion impossible. Vérifiez votre connexion réseau.');
    } finally {
      if (mounted) setState(() => _enCours = false);
    }
  }

  void _motDePasseOublie() {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Mot de passe oublié'),
        content: const Text(
          'Contactez votre administrateur ou votre superviseur pour réinitialiser '
          'votre mot de passe.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('OK')),
        ],
      ),
    );
  }

  void _continuerAvecGoogle() {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('La connexion avec Google n\'est pas encore disponible.')),
    );
  }

  void _allerVersInscription() {
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const SignupScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _EnteteAbonex(
              titre: 'Abonex',
              soustitre: 'Gérez vos abonnements\nen toute simplicité',
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 32, 24, 28),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text(
                      'Bon retour !',
                      style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppTheme.bleuMarine),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Connectez-vous pour accéder à votre compte',
                      style: TextStyle(fontSize: 14, color: AppTheme.texteSecondaire, fontWeight: FontWeight.w500),
                    ),
                    const SizedBox(height: 26),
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
                        hintText: 'Mot de passe',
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
                    Row(
                      children: [
                        SizedBox(
                          height: 22,
                          width: 22,
                          child: Checkbox(
                            value: _seSouvenir,
                            activeColor: AppTheme.rouge,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
                            onChanged: (v) => setState(() => _seSouvenir = v ?? true),
                          ),
                        ),
                        const SizedBox(width: 8),
                        const Text('Se souvenir de moi',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: AppTheme.bleuMarine)),
                        const Spacer(),
                        GestureDetector(
                          onTap: _motDePasseOublie,
                          child: const Text(
                            'Mot de passe oublié ?',
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.rouge),
                          ),
                        ),
                      ],
                    ),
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
                    const SizedBox(height: 22),
                    _BoutonDegrade(
                      enCours: _enCours,
                      actif: _champsValides,
                      texte: 'Se connecter',
                      onPressed: _seConnecter,
                    ),
                    const SizedBox(height: 22),
                    Row(
                      children: [
                        const Expanded(child: Divider(color: Color(0xFFE3E6EE))),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          child: Text('ou', style: TextStyle(color: AppTheme.texteTertiaire, fontWeight: FontWeight.w600)),
                        ),
                        const Expanded(child: Divider(color: Color(0xFFE3E6EE))),
                      ],
                    ),
                    const SizedBox(height: 22),
                    OutlinedButton(
                      onPressed: _continuerAvecGoogle,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppTheme.bleuMarine,
                        side: const BorderSide(color: Color(0xFFE3E6EE)),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: const [
                          GoogleGIcon(size: 20),
                          SizedBox(width: 12),
                          Text('Continuer avec Google', style: TextStyle(fontWeight: FontWeight.w700)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 26),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text('Vous n\u2019avez pas de compte ? ',
                            style: TextStyle(fontSize: 13.5, color: AppTheme.texteSecondaire)),
                        GestureDetector(
                          onTap: _allerVersInscription,
                          child: const Text(
                            'Créer un compte',
                            style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppTheme.rouge),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    const Text(
                      'Abonex — ITDEV Space',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 11, color: AppTheme.texteTertiaire, fontWeight: FontWeight.w600),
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

/// En-tête bleu marine incurvé, réutilisé par l'écran de connexion et
/// l'écran d'inscription pour garder une identité visuelle cohérente.
class _EnteteAbonex extends StatelessWidget {
  final String titre;
  final String soustitre;
  const _EnteteAbonex({required this.titre, required this.soustitre});

  @override
  Widget build(BuildContext context) {
    return ClipPath(
      clipper: _VagueClipper(),
      child: Container(
        width: double.infinity,
        padding: EdgeInsets.fromLTRB(24, MediaQuery.of(context).padding.top + 28, 24, 64),
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: AppTheme.degradeMarque,
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: Column(
          children: [
            const AbonexLogo(size: 76, radius: 20),
            const SizedBox(height: 18),
            RichText(
              textAlign: TextAlign.center,
              text: TextSpan(
                style: const TextStyle(fontSize: 34, fontWeight: FontWeight.w800, letterSpacing: 0.2),
                children: [
                  TextSpan(text: titre.substring(0, titre.length - 1), style: const TextStyle(color: Colors.white)),
                  TextSpan(text: titre.substring(titre.length - 1), style: const TextStyle(color: Color(0xFF6FA0FF))),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Text(
              soustitre,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 14.5, color: Colors.white.withOpacity(0.75), fontWeight: FontWeight.w500, height: 1.35),
            ),
          ],
        ),
      ),
    );
  }
}

/// Bord inférieur en vague douce pour l'en-tête — reprend l'esthétique de
/// la maquette (grande courbe asymétrique plutôt qu'un simple rectangle).
class _VagueClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final path = Path()
      ..lineTo(0, size.height - 48)
      ..quadraticBezierTo(size.width * 0.25, size.height, size.width * 0.52, size.height - 22)
      ..quadraticBezierTo(size.width * 0.78, size.height - 44, size.width, size.height - 6)
      ..lineTo(size.width, 0)
      ..close();
    return path;
  }

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

/// Bouton principal en dégradé bleu, utilisé pour "Se connecter" et
/// "Créer mon compte".
class _BoutonDegrade extends StatelessWidget {
  final bool enCours;
  final bool actif;
  final String texte;
  final VoidCallback onPressed;
  const _BoutonDegrade({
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
