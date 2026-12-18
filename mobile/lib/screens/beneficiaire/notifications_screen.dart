import 'package:flutter/material.dart';
import '../../models/notification_item.dart';
import '../../services/api_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/erreur_banniere.dart';

/// Onglet « Notifications » (cf. PARTIE E du NEXT_STEPS.md). Contenu embarqué
/// dans le shell `OffresScreen` (pas de Scaffold/AppBar propre).
/// GET /v1/notifications, liste avec NotificationItem.libelle (UC-32).
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<NotificationItem>? _notifications;
  Object? _erreur;
  bool _chargement = true;

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    setState(() {
      _chargement = true;
      _erreur = null;
    });
    try {
      final reponse = await ApiService.instance.get('/notifications');
      final donnees = (reponse['donnees'] as List? ?? []);
      if (!mounted) return;
      setState(() {
        _notifications = donnees.map((e) => NotificationItem.fromJson(e as Map<String, dynamic>)).toList();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _erreur = e);
    } finally {
      if (mounted) setState(() => _chargement = false);
    }
  }

  IconData _icone(String typeEvenement) {
    switch (typeEvenement) {
      case 'RappelJ3':
        return Icons.alarm;
      case 'ConfirmationPaiement':
        return Icons.check_circle_outline;
      case 'EchecPaiement':
        return Icons.error_outline;
      case 'ChangementGestionnaire':
        return Icons.swap_horiz;
      case 'FinEssai':
        return Icons.hourglass_bottom;
      case 'FinPause':
        return Icons.play_circle_outline;
      case 'RecompenseParrainage':
        return Icons.card_giftcard;
      case 'DowngradeApplique':
        return Icons.trending_down;
      case 'EcartReconciliationDetecte':
        return Icons.warning_amber;
      default:
        return Icons.notifications_none;
    }
  }

  String _formaterDate(DateTime date) {
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year} '
        '${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    if (_chargement) return const Center(child: CircularProgressIndicator());

    return RefreshIndicator(
      onRefresh: _charger,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          ErreurBanniere(erreur: _erreur),
          if (_notifications == null || _notifications!.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 48),
              child: Center(child: Text('Aucune notification pour le moment.')),
            )
          else
            ..._notifications!.map(
              (n) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: AppTheme.bleuMarine.withOpacity(0.1),
                    child: Icon(_icone(n.typeEvenement), color: AppTheme.bleuMarine, size: 20),
                  ),
                  title: Text(n.libelle),
                  subtitle: Text('${_formaterDate(n.dateEnvoi)} · ${n.canal}'),
                ),
              ),
            ),
        ],
      ),
    );
  }
}