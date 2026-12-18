import 'package:flutter/material.dart';

/// Thème de l'application — identité visuelle "Abonex" : bleu marine profond
/// en couleur de marque (en-têtes, dégradés, éléments actifs), bleu azur en
/// accent principal (boutons, liens), fond clair neutre pour les contenus.
///
/// Les noms historiques des constantes (bleuMarine, bleuAccent, orAccent,
/// fondClair, rouge, rougeFonce) sont conservés pour ne pas casser les
/// écrans existants qui les référencent ; seules les valeurs ont changé
/// pour suivre la nouvelle charte Abonex.
class AppTheme {
  /// Bleu azur — couleur de marque principale (boutons, liens, éléments actifs).
  static const Color rouge = Color(0xFF2F6FED);
  static const Color rougeFonce = Color(0xFF1A4FD6);

  /// Bleu marine profond — en-têtes, dégradés de marque, titres forts.
  static const Color bleuMarine = Color(0xFF0B1A3D);
  static const Color bleuMarineClair = Color(0xFF152B5C);

  /// Bleu informatif (statuts "Essai", liens secondaires).
  static const Color bleuAccent = Color(0xFF3A6EA5);

  /// Doré — accent secondaire (paliers de fidélité, badges premium).
  static const Color orAccent = Color(0xFFC9972B);

  static const Color fondClair = Color(0xFFF5F7FB);
  static const Color blanc = Colors.white;

  /// Dégradé principal de marque — en-têtes de connexion/inscription,
  /// boutons d'action principaux.
  static const List<Color> degradeMarque = [
    Color(0xFF13275A),
    Color(0xFF0B1A3D),
  ];
  static const List<Color> degradeBouton = [
    Color(0xFF4F86F7),
    Color(0xFF1A4FD6),
  ];

  static const Color texteSecondaire = Color(0xFF6B6F7B);
  static const Color texteTertiaire = Color(0xFF9A9EA8);
  static const Color bordureLegere = Color(0xFFE3E6EE);

  static ThemeData get theme {
    final base = ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: fondClair,
      colorScheme: ColorScheme.fromSeed(
        seedColor: rouge,
        primary: rouge,
        secondary: bleuMarine,
        surface: blanc,
      ),
      fontFamily: 'Roboto',
    );

    return base.copyWith(
      appBarTheme: const AppBarTheme(
        backgroundColor: bleuMarine,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: TextStyle(
          color: Colors.white,
          fontSize: 19,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.1,
        ),
        iconTheme: IconThemeData(color: Colors.white),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: rouge,
          foregroundColor: Colors.white,
          disabledBackgroundColor: rouge.withOpacity(0.4),
          // `Size.fromHeight(52)` équivaut à `Size(double.infinity, 52)` : une largeur minimale
          // infinie imposée par défaut à TOUS les ElevatedButton de l'app. Sans danger pour un
          // bouton seul dans une Column, mais ça fait planter le layout (« BoxConstraints
          // forces an infinite width ») dès qu'un bouton est placé dans une Row à côté d'un
          // autre widget (Fidélité, Groupe, Candidatures...). Largeur minimale bornée à la
          // place ; les boutons pleine largeur continuent d'utiliser
          // `SizedBox(width: double.infinity, child: ElevatedButton(...))`.
          minimumSize: const Size(88, 52),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15, letterSpacing: 0.3),
          elevation: 0,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: bleuMarine,
          // Même correction que pour `elevatedButtonTheme` ci-dessus.
          minimumSize: const Size(88, 52),
          side: const BorderSide(color: Color(0xFFDDE1EA)),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: rouge,
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF4F5F8),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide.none,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: BorderSide.none,
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: rouge, width: 1.6),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      ),
      cardTheme: CardThemeData(
        elevation: 0,
        color: Colors.white,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: Color(0xFFEDEFF4)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        indicatorColor: rouge.withOpacity(0.12),
        labelTextStyle: MaterialStateProperty.resolveWith((states) => TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: states.contains(MaterialState.selected) ? rouge : const Color(0xFF6B6F7B),
            )),
        iconTheme: MaterialStateProperty.resolveWith((states) => IconThemeData(
              color: states.contains(MaterialState.selected) ? rouge : const Color(0xFF6B6F7B),
            )),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: SegmentedButton.styleFrom(
          selectedBackgroundColor: rouge,
          selectedForegroundColor: Colors.white,
          foregroundColor: bleuMarine,
          side: const BorderSide(color: Color(0xFFE3E6EE)),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: rouge),
      dividerTheme: const DividerThemeData(color: Color(0xFFEDEFF4), space: 24),
    );
  }
}