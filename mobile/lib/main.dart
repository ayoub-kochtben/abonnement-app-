import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'services/session_provider.dart';
import 'theme/app_theme.dart';
import 'screens/login_screen.dart';
import 'screens/beneficiaire/offres_screen.dart';
import 'screens/gestionnaire/portefeuille_screen.dart';

void main() {
  runApp(const GestionAbonnementsApp());
}

class GestionAbonnementsApp extends StatelessWidget {
  const GestionAbonnementsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => SessionProvider()..initialiser()),
      ],
      child: MaterialApp(
        title: 'Abonex',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.theme,
        home: const DemarrageScreen(),
      ),
    );
  }
}

/// Écran de démarrage : affiche un splash tant que la session n'est pas
/// initialisée (jeton persisté rechargé depuis le stockage local), puis
/// redirige vers l'écran d'accueil du bon profil si déjà connecté, sinon
/// vers l'écran de connexion (cf. PARTIE E du NEXT_STEPS.md).
class DemarrageScreen extends StatelessWidget {
  const DemarrageScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Consumer<SessionProvider>(
      builder: (context, session, _) {
        if (!session.initialise) {
          return const Scaffold(
            backgroundColor: AppTheme.fondClair,
            body: Center(child: CircularProgressIndicator(color: AppTheme.rouge)),
          );
        }

        if (session.estConnecte) {
          return session.profil == ProfilUtilisateur.beneficiaire
              ? const OffresScreen()
              : const PortefeuilleScreen();
        }

        return const LoginScreen();
      },
    );
  }
}
