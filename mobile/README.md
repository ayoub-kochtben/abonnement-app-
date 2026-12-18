# Application mobile « Gestion des Abonnements »

Application Flutter consommant l'API REST du module backend « Gestion des
Abonnements » (cf. `../backend/README.md`), pour deux profils d'utilisateurs :
**Bénéficiaire** et **Gestionnaire** de terrain (cf. rapport §2.3 et §4.4).

## Prérequis

- Flutter SDK ≥ 3.3 (canal stable)
- Un émulateur Android, un simulateur iOS, ou un appareil physique
- Le backend du module (cf. `../backend/`) démarré et accessible depuis l'appareil
  choisi

## ⚠️ Étape indispensable avant le premier lancement

Ce dépôt ne contient **que le code source Dart** (`lib/`, `pubspec.yaml`). Les
dossiers `android/` et `ios/` (projets natifs générés par Flutter) sont absents et
doivent être régénérés une seule fois, à la racine de `mobile/` :

```bash
cd mobile
flutter create . --platforms=android,ios --org com.itdevspace
```

Cette commande ne touche pas aux fichiers déjà présents sous `lib/`, elle ajoute
uniquement l'enveloppe native manquante.

### Permission de géolocalisation (écran d'encaissement hors-ligne)

L'écran `lib/screens/gestionnaire/encaissement_screen.dart` utilise le package
`geolocator` pour relever automatiquement la position du gestionnaire au moment de
l'encaissement (cf. UC-16). Une fois `android/` et `ios/` générés, ajouter :

- **Android** — dans `android/app/src/main/AndroidManifest.xml`, avant la balise
  `<application>` :
  ```xml
  <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>
  <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION"/>
  ```
- **iOS** — dans `ios/Runner/Info.plist` :
  ```xml
  <key>NSLocationWhenInUseUsageDescription</key>
  <string>La géolocalisation est utilisée pour horodater et localiser les encaissements réalisés sur le terrain.</string>
  ```

## Installation et lancement

```bash
cd mobile
flutter pub get
flutter run
```

## Adresse de l'API backend

`lib/services/api_service.dart` définit `ApiService.baseUrl`, à ajuster selon
l'environnement d'exécution :

| Environnement                     | Valeur de `baseUrl`            |
|------------------------------------|---------------------------------|
| Émulateur Android                  | `http://10.0.2.2:4000/v1` (valeur par défaut) |
| Simulateur iOS / Flutter Web       | `http://localhost:4000/v1`      |
| Appareil physique (même réseau Wi-Fi que le backend) | `http://<ip-de-la-machine-de-dev>:4000/v1` |

## Connexion (`/v1/auth/login`)

L'écran de connexion (`lib/screens/login_screen.dart`) appelle `POST /v1/auth/login` du
backend (e-mail + mot de passe réellement vérifiés côté serveur, cf. `../backend/README.md`)
et utilise l'`acteurId` renvoyé par le serveur comme identifiant de session. Le bouton
« Créer un compte » ouvre un formulaire qui appelle `POST /v1/auth/register`. Comptes de
démonstration : voir `../DEMO_DATA_GUIDE.md`.

## Structure du code

```
lib/
  main.dart                          # Point d'entrée, MultiProvider, splash puis redirection
  theme/app_theme.dart               # Thème Material 3 (bleu marine / or)
  services/
    api_service.dart                 # Client HTTP (jeton JWT persistant, erreurs API)
    session_provider.dart            # État de connexion (profil, identifiant)
  models/                            # DTOs : Abonnement, AbonnementGroupe, AffectationCandidature,
                                      # CandidatureGestionnaire, DemandeAbonnement, NotificationItem,
                                      # TypeAbonnement
  widgets/
    erreur_banniere.dart             # Bannière d'erreur réutilisable (ApiException)
    tunisian_flag.dart                # Pictogramme drapeau utilisé dans les app bars
  screens/
    login_screen.dart                # Connexion (/v1/auth/login) + inscription (/v1/auth/register)
    beneficiaire/
      offres_screen.dart             # Accueil Bénéficiaire (shell + navigation inférieure)
      souscription_screen.dart       # Souscription + paiement en ligne / chez le gestionnaire
      mon_abonnement_screen.dart     # Mon abonnement (pause / upgrade / downgrade / engagement)
      fidelite_screen.dart           # Points de fidélité, parrainage
      abonnement_groupe_screen.dart  # Abonnement groupé (UC-31)
      devenir_gestionnaire_screen.dart # Candidature spontanée (UC-06)
      notifications_screen.dart      # Historique des notifications
    gestionnaire/
      portefeuille_screen.dart       # Accueil Gestionnaire (shell + navigation : Portefeuille/
                                      # Candidatures/Mentorat), demandes rattachées
      candidatures_screen.dart       # Dossiers affectés + avis Favorable/Défavorable (UC-10)
      coopter_candidat_screen.dart   # Cooptation d'un candidat (UC-07)
      mentorat_screen.dart           # Indicateurs de mentorat, stagiaire ou mentor (UC-23)
      encaissement_screen.dart       # Encaissement hors-ligne + géolocalisation
```

## Tests

Aucun test `flutter_test` n'existe encore dans ce dépôt (cf. `NEXT_STEPS.md`,
PARTIE F) — `flutter_test` est déjà déclaré en dev-dependency dans `pubspec.yaml`,
prêt à accueillir des tests de widgets sur les écrans principaux.
