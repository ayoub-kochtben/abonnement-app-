import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

/// Monogramme de marque "Abonex" — carré arrondi en dégradé bleu avec un
/// "A" stylisé, repris dans l'écran de connexion, l'écran d'inscription et
/// les en-têtes des espaces Bénéficiaire / Gestionnaire pour une identité
/// visuelle cohérente sur toute l'application.
class AbonexLogo extends StatelessWidget {
  final double size;
  final double radius;
  const AbonexLogo({super.key, this.size = 64, this.radius = 18});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF4F86F7), Color(0xFF1540A8)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(
            color: AppTheme.bleuMarine.withOpacity(0.28),
            blurRadius: size * 0.18,
            offset: Offset(0, size * 0.06),
          ),
        ],
      ),
      alignment: Alignment.center,
      child: CustomPaint(
        size: Size(size * 0.55, size * 0.5),
        painter: _AbonexMarkPainter(),
      ),
    );
  }
}

/// Dessine un "A" géométrique traversé d'une ellipse, évoquant une orbite —
/// clin d'œil au suivi/pilotage des abonnements.
class _AbonexMarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paintA = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.fill;

    final path = Path()
      ..moveTo(size.width * 0.5, 0)
      ..lineTo(size.width * 0.98, size.height)
      ..lineTo(size.width * 0.74, size.height)
      ..lineTo(size.width * 0.62, size.height * 0.72)
      ..lineTo(size.width * 0.38, size.height * 0.72)
      ..lineTo(size.width * 0.26, size.height)
      ..lineTo(size.width * 0.02, size.height)
      ..close();
    canvas.drawPath(path, paintA);

    final bar = Paint()..color = Colors.white;
    canvas.drawRect(
      Rect.fromLTWH(size.width * 0.41, size.height * 0.5, size.width * 0.18, size.height * 0.1),
      bar,
    );

    final orbite = Paint()
      ..color = Colors.white.withOpacity(0.9)
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.height * 0.07
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromLTWH(-size.width * 0.05, size.height * 0.28, size.width * 1.1, size.height * 0.5),
      -0.5,
      2.6,
      false,
      orbite,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Petite variante compacte pour les barres d'application : logo + nom.
class AbonexBrandMark extends StatelessWidget {
  final double logoSize;
  final Color textColor;
  final bool afficherLogo;
  final double fontSize;
  const AbonexBrandMark({
    super.key,
    this.logoSize = 26,
    this.textColor = Colors.white,
    this.afficherLogo = true,
    this.fontSize = 17,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (afficherLogo) ...[
          AbonexLogo(size: logoSize, radius: logoSize * 0.3),
          const SizedBox(width: 10),
        ],
        RichText(
          text: TextSpan(
            style: TextStyle(fontSize: fontSize, fontWeight: FontWeight.w800, color: textColor),
            children: const [
              TextSpan(text: 'Abone'),
              TextSpan(text: 'x', style: TextStyle(color: Color(0xFF7FA8FF))),
            ],
          ),
        ),
      ],
    );
  }
}

/// Icône "G" simplifiée pour le bouton "Continuer avec Google" — pas de
/// dépendance à une image réseau ou un paquet d'icônes de marque.
class GoogleGIcon extends StatelessWidget {
  final double size;
  const GoogleGIcon({super.key, this.size = 20});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(painter: _GoogleGPainter()),
    );
  }
}

class _GoogleGPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2;
    final strokeWidth = size.width * 0.22;
    final rect = Rect.fromCircle(center: center, radius: radius - strokeWidth / 2);

    final colors = <Color>[
      const Color(0xFF4285F4),
      const Color(0xFF34A853),
      const Color(0xFFFBBC05),
      const Color(0xFFEA4335),
    ];
    const sweep = 1.5708; // quart de cercle
    for (var i = 0; i < 4; i++) {
      final paint = Paint()
        ..color = colors[i]
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.butt;
      canvas.drawArc(rect, -1.5708 + i * sweep + 0.06, sweep - 0.12, false, paint);
    }

    final barPaint = Paint()..color = const Color(0xFF4285F4);
    canvas.drawRect(
      Rect.fromLTWH(center.dx, center.dy - strokeWidth / 2, radius - strokeWidth * 0.1, strokeWidth),
      barPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
