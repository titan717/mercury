import 'package:material_ui/material_ui.dart';

import '../../app/config.dart';
import '../../app/theme/tokens.dart';

/// Resolves server-relative media paths like `/v1/attachments/:id`.
String? mediaUrl(String? url) {
  if (url == null || url.isEmpty) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return '${AppConfig.apiBase}$url';
  return null;
}

class Avatar extends StatelessWidget {
  const Avatar({
    super.key,
    required this.name,
    this.url,
    this.size = 40,
    this.online,
    this.square = false,
  });

  final String name;
  final String? url;
  final double size;
  final bool? online;
  final bool square;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final initials = name.trim().isEmpty
        ? '?'
        : name
              .trim()
              .split(RegExp(r'\s+'))
              .take(2)
              .map((w) => w.characters.first.toUpperCase())
              .join();
    final hue =
        name.codeUnits.fold<int>(0, (a, b) => (a * 31 + b) & 0xffff) % 360;
    final bg = HSLColor.fromAHSL(1, hue.toDouble(), 0.45, 0.42).toColor();
    final src = mediaUrl(url);
    final radius = square
        ? BorderRadius.circular(size * 0.3)
        : BorderRadius.circular(size);
    Widget face = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: bg, borderRadius: radius),
      child: Text(
        initials,
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.38,
        ),
      ),
    );
    if (src != null) {
      face = ClipRRect(
        borderRadius: radius,
        child: Image.network(
          src,
          width: size,
          height: size,
          fit: BoxFit.cover,
          cacheWidth: (size * 3).round(),
          errorBuilder: (_, _, _) => face,
          frameBuilder: (_, child, frame, sync) =>
              frame == null && !sync ? face : child,
        ),
      );
    }
    return Semantics(
      label: '$name avatar',
      image: true,
      child: SizedBox(
        width: size,
        height: size,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            face,
            if (online != null)
              Positioned(
                right: -1,
                bottom: -1,
                child: Container(
                  width: size * 0.3,
                  height: size * 0.3,
                  decoration: BoxDecoration(
                    color: online! ? p.online : p.text3,
                    shape: BoxShape.circle,
                    border: Border.all(color: p.surface1, width: 2),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
