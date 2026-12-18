import 'package:flutter/foundation.dart';
import 'api_service.dart';

enum ProfilUtilisateur { beneficiaire, gestionnaire }

/// Gère l'état de connexion et le profil courant (Bénéficiaire ou Gestionnaire de
/// terrain), les deux profils d'utilisateurs distincts de l'application Flutter
/// (cf. §2.3 du rapport). L'authentification elle-même est déléguée au module
/// Authentification externe (hors périmètre, cf. §2.2.1) : ce provider ne fait que
/// conserver le jeton JWT reçu et l'identifiant / rôle qu'il transporte.
class SessionProvider extends ChangeNotifier {
  String? utilisateurId;
  ProfilUtilisateur? profil;
  bool initialise = false;

  Future<void> initialiser() async {
    await ApiService.instance.chargerJetonPersiste();
    initialise = true;
    notifyListeners();
  }

  /// Dans un système réel, ce jeton proviendrait du module Authentification externe.
  /// Ce squelette simule la connexion à des fins de démonstration de l'app.
  Future<void> connecter({
    required String jeton,
    required String id,
    required ProfilUtilisateur profilChoisi,
  }) async {
    await ApiService.instance.definirJeton(jeton);
    utilisateurId = id;
    profil = profilChoisi;
    notifyListeners();
  }

  Future<void> deconnecter() async {
    await ApiService.instance.deconnecter();
    utilisateurId = null;
    profil = null;
    notifyListeners();
  }

  bool get estConnecte => ApiService.instance.estConnecte && utilisateurId != null;
}
