import 'dart:ui';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

const kPink = Color(0xFFFF2A85);
const kOrange = Color(0xFFFF7300);

/// Animated-feel dark backdrop with pink/orange glows that the glass blurs.
class NxlBackground extends StatelessWidget {
  const NxlBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        const Positioned.fill(
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFF160A1E), Color(0xFF0B0B14), Color(0xFF1A0D08)],
              ),
            ),
          ),
        ),
        const Positioned(
            top: -120, right: -80, child: _Glow(color: kPink, size: 320)),
        const Positioned(
            bottom: 60, left: -110, child: _Glow(color: kOrange, size: 300)),
        const Positioned(
            top: 320, left: -140, child: _Glow(color: Color(0xFF7B2AFF), size: 260)),
        child,
      ],
    );
  }
}

class _Glow extends StatelessWidget {
  const _Glow({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(colors: [
          color.withValues(alpha: 0.38),
          color.withValues(alpha: 0),
        ]),
      ),
    );
  }
}

/// Liquid-glass surface: backdrop blur, translucent fill, bright rim,
/// soft inner highlight.
class Glass extends StatelessWidget {
  const Glass({
    super.key,
    required this.child,
    this.radius = 24,
    this.padding = const EdgeInsets.all(16),
    this.blur = 18,
    this.opacity = 0.10,
  });

  final Widget child;
  final double radius;
  final EdgeInsets padding;
  final double blur;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
        child: Container(
          padding: padding,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(radius),
            gradient: LinearGradient(
              begin: Alignment.topRight,
              end: Alignment.bottomLeft,
              colors: [
                Colors.white.withValues(alpha: opacity + 0.08),
                Colors.white.withValues(alpha: opacity * 0.45),
              ],
            ),
            border: Border.all(
                color: Colors.white.withValues(alpha: 0.28), width: 0.8),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.25),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: child,
        ),
      ),
    );
  }
}

class Avatar extends StatelessWidget {
  const Avatar({super.key, this.url, this.name = '', this.size = 46});
  final String? url;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final valid = url != null && url!.startsWith('http');
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(2),
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(colors: [kPink, kOrange]),
      ),
      child: CircleAvatar(
        backgroundColor: const Color(0xFF2A2A3A),
        backgroundImage: valid ? CachedNetworkImageProvider(url!) : null,
        child: valid
            ? null
            : Text(name.isNotEmpty ? name.characters.first : '؟',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: size * 0.42,
                    fontWeight: FontWeight.bold)),
      ),
    );
  }
}

class OfflineBanner extends StatelessWidget {
  const OfflineBanner({super.key, required this.online});
  final bool online;

  @override
  Widget build(BuildContext context) {
    if (online) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Glass(
        radius: 16,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off, color: Colors.amber, size: 18),
            SizedBox(width: 8),
            Text('من غير نت — بيعرض آخر بيانات محفوظة',
                style: TextStyle(color: Colors.white, fontSize: 13)),
          ],
        ),
      ),
    );
  }
}
