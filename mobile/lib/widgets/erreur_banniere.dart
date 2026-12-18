import 'package:flutter/material.dart';
import '../services/api_service.dart';

/// Bannière d'erreur réutilisable pour afficher une [ApiException] de façon
/// cohérente dans tous les écrans (cf. PARTIE E / transverse du NEXT_STEPS.md).
class ErreurBanniere extends StatelessWidget {
  final Object? erreur;
  final VoidCallback? onFermer;

  const ErreurBanniere({super.key, required this.erreur, this.onFermer});

  String _message(Object erreur) {
    if (erreur is ApiException) return erreur.message;
    return 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';
  }

  @override
  Widget build(BuildContext context) {
    if (erreur == null) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.red.shade50,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.red.shade200),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline, color: Colors.red.shade700, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              _message(erreur!),
              style: TextStyle(color: Colors.red.shade900),
            ),
          ),
          if (onFermer != null)
            IconButton(
              icon: const Icon(Icons.close, size: 18),
              color: Colors.red.shade700,
              onPressed: onFermer,
              padding: EdgeInsets.zero,
              constraints: const BoxConstraints(),
            ),
        ],
      ),
    );
  }
}

/// Affiche un SnackBar d'erreur standardisé à partir d'une exception quelconque.
void afficherErreurSnackBar(BuildContext context, Object erreur) {
  final message = erreur is ApiException ? erreur.message : 'Une erreur est survenue.';
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(content: Text(message), backgroundColor: Colors.red.shade700),
  );
}
