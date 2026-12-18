import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

/// Exception levée lorsque l'API retourne une erreur structurée
/// (code métier, message, horodatage — cf. §3.6.3 du rapport).
class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;

  ApiException(this.statusCode, this.code, this.message);

  @override
  String toString() => '[$code] $message ($statusCode)';
}

/// Client HTTP unique pour consommer l'API REST du module Gestion des Abonnements.
/// Toutes les routes sont préfixées par /v1 (cf. §3.6.1 — Conventions générales).
class ApiService {
  ApiService._();
  static final ApiService instance = ApiService._();

  /// Adresse de base de l'API. À adapter selon l'environnement :
  /// - émulateur Android : http://10.0.2.2:4000
  /// - simulateur iOS / web : http://localhost:4000
  /// - appareil physique : http://<ip-machine-dev>:4000
  static const String baseUrl = 'http://10.0.2.2:4000/v1';

  String? _jeton;

  Future<void> chargerJetonPersiste() async {
    final prefs = await SharedPreferences.getInstance();
    _jeton = prefs.getString('jwt');
  }

  Future<void> definirJeton(String jeton) async {
    _jeton = jeton;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('jwt', jeton);
  }

  Future<void> deconnecter() async {
    _jeton = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('jwt');
  }

  bool get estConnecte => _jeton != null;

  Map<String, String> get _entetes => {
        'Content-Type': 'application/json',
        if (_jeton != null) 'Authorization': 'Bearer $_jeton',
      };

  Future<dynamic> get(String chemin, {Map<String, String>? query}) async {
    final uri = Uri.parse('$baseUrl$chemin').replace(queryParameters: query);
    final reponse = await http.get(uri, headers: _entetes);
    return _traiterReponse(reponse);
  }

  Future<dynamic> post(String chemin, {Map<String, dynamic>? corps, Map<String, String>? entetesSupplementaires}) async {
    final uri = Uri.parse('$baseUrl$chemin');
    final entetes = {..._entetes, ...?entetesSupplementaires};
    final reponse = await http.post(uri, headers: entetes, body: jsonEncode(corps ?? {}));
    return _traiterReponse(reponse);
  }

  Future<dynamic> patch(String chemin, {Map<String, dynamic>? corps}) async {
    final uri = Uri.parse('$baseUrl$chemin');
    final reponse = await http.patch(uri, headers: _entetes, body: jsonEncode(corps ?? {}));
    return _traiterReponse(reponse);
  }

  dynamic _traiterReponse(http.Response reponse) {
    if (reponse.statusCode >= 200 && reponse.statusCode < 300) {
      if (reponse.body.isEmpty) return null;
      return jsonDecode(reponse.body);
    }

    try {
      final corpsErreur = jsonDecode(reponse.body);
      throw ApiException(
        reponse.statusCode,
        corpsErreur['code'] ?? 'ERREUR_INCONNUE',
        corpsErreur['message'] ?? 'Une erreur est survenue',
      );
    } on FormatException {
      throw ApiException(reponse.statusCode, 'ERREUR_INCONNUE', 'Une erreur est survenue');
    }
  }
}
