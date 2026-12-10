import 'dart:async';

import 'package:emoji_picker_flutter/emoji_picker_flutter.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../../../core/models/message.dart';
import '../../../core/ui/states.dart';
import '../state/chat_session.dart';
import 'message_tile.dart';

bool get _isDesktop =>
    !kIsWeb &&
    (defaultTargetPlatform == TargetPlatform.windows ||
        defaultTargetPlatform == TargetPlatform.macOS ||
        defaultTargetPlatform == TargetPlatform.linux);

class _Pending {
  _Pending(this.name, this.bytes);
  final String name;
  final Uint8List bytes;
  Attachment? uploaded;
  Object? error;
}

class Composer extends ConsumerStatefulWidget {
  const Composer({
    super.key,
    required this.chatId,
    this.replyTo,
    this.editing,
    required this.onClearContext,
    this.placeholder = 'Message',
  });

  final String chatId;
  final MsgView? replyTo;
  final MsgView? editing;
  final VoidCallback onClearContext;
  final String placeholder;

  @override
  ConsumerState<Composer> createState() => ComposerState();
}

class ComposerState extends ConsumerState<Composer> {
  final _c = TextEditingController();
  final _focus = FocusNode();
  bool _emoji = false;
  final _pending = <_Pending>[];
  DateTime _lastTyping = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void didUpdateWidget(Composer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.editing != null && widget.editing?.id != oldWidget.editing?.id) {
      _c.text = widget.editing!.body.text;
      _focus.requestFocus();
    } else if (widget.replyTo != null &&
        widget.replyTo?.id != oldWidget.replyTo?.id) {
      _focus.requestFocus();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    _focus.dispose();
    super.dispose();
  }

  void focus() => _focus.requestFocus();

  void _onChanged(String v) {
    setState(() {});
    final now = DateTime.now();
    if (v.isNotEmpty &&
        now.difference(_lastTyping) > const Duration(seconds: 3)) {
      _lastTyping = now;
      ref.read(chatSessionProvider)?.sync.sendTyping(widget.chatId);
    }
  }

  bool get _uploading =>
      _pending.any((p) => p.uploaded == null && p.error == null);
  bool get _canSend =>
      !_uploading &&
      (_c.text.trim().isNotEmpty || _pending.any((p) => p.uploaded != null));

  Future<void> _showCap() => showDialog<void>(
    context: context,
    builder: (c) => AlertDialog(
      title: const Text('Attachment limit reached'),
      content: const Text(
        'You can send ${ChatSession.attachmentsPerHour} attachments per hour. '
        'Try again a little later. Paid plans with higher limits are coming.',
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(c).pop(),
          child: const Text('OK'),
        ),
      ],
    ),
  );

  Future<void> _attach() async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    final left = await s.attachmentsLeft() - _pending.length;
    if (left <= 0) {
      await _showCap();
      return;
    }
    final List<XFile> files;
    try {
      files = await ImagePicker().pickMultiImage(
        limit: left > 1 ? left : null,
        imageQuality: 88,
        maxWidth: 2560,
      );
    } on Object catch (e) {
      if (mounted) showError(context, e);
      return;
    }
    if (files.isEmpty) return;
    for (final f in files.take(left)) {
      final p = _Pending(f.name, await f.readAsBytes());
      setState(() => _pending.add(p));
      unawaited(_upload(p, f.mimeType ?? _mimeOf(f.name)));
    }
  }

  static String _mimeOf(String name) {
    final n = name.toLowerCase();
    if (n.endsWith('.png')) return 'image/png';
    if (n.endsWith('.gif')) return 'image/gif';
    if (n.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }

  Future<void> _upload(_Pending p, String mime) async {
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    try {
      final a = await s.upload(p.bytes, p.name, mime);
      if (mounted) setState(() => p.uploaded = a);
    } on Object catch (raw) {
      final e = ApiError.from(raw);
      if (!mounted) return;
      setState(() => p.error = e);
      if (e.code == 'attachment_limit' || e.status == 429) {
        setState(() => _pending.remove(p));
        await _showCap();
      }
    }
  }

  Future<void> _send() async {
    if (!_canSend) return;
    final s = ref.read(chatSessionProvider);
    if (s == null) return;
    final text = _c.text.trim();
    final atts = [for (final p in _pending) ?p.uploaded];
    final reply = widget.replyTo;
    final editing = widget.editing;
    _c.clear();
    setState(_pending.clear);
    widget.onClearContext();
    if (editing != null) {
      try {
        await s.edit(
          widget.chatId,
          editing.id,
          MessageBody(
            text: text,
            attachments: editing.body.attachments,
            replyTo: editing.body.replyTo,
          ),
        );
      } on Object catch (e) {
        if (mounted) showError(context, e);
      }
      return;
    }
    await s.send(
      widget.chatId,
      MessageBody(
        text: text,
        attachments: atts,
        replyTo: reply == null || reply.isLocal ? null : reply.id,
      ),
    );
  }

  KeyEventResult _onKey(FocusNode node, KeyEvent e) {
    if (e is! KeyDownEvent) return KeyEventResult.ignored;
    if (e.logicalKey == LogicalKeyboardKey.escape &&
        (widget.replyTo != null || widget.editing != null)) {
      if (widget.editing != null) _c.clear();
      widget.onClearContext();
      return KeyEventResult.handled;
    }
    if (_isDesktop &&
        e.logicalKey == LogicalKeyboardKey.enter &&
        !HardwareKeyboard.instance.isShiftPressed) {
      _send();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final ctx = widget.editing ?? widget.replyTo;
    return Material(
      color: p.bg,
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (ctx != null)
              Container(
                padding: const EdgeInsets.fromLTRB(
                  Space.s4,
                  Space.s2,
                  Space.s2,
                  0,
                ),
                child: Row(
                  children: [
                    Icon(
                      widget.editing != null
                          ? Icons.edit_rounded
                          : Icons.reply_rounded,
                      size: 16,
                      color: p.accent,
                    ),
                    const SizedBox(width: Space.s2),
                    Expanded(
                      child: Text(
                        widget.editing != null
                            ? 'Editing message'
                            : 'Replying: ${ctx.body.preview}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(color: p.text2, fontSize: 13),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Cancel',
                      icon: const Icon(Icons.close_rounded, size: 18),
                      onPressed: () {
                        if (widget.editing != null) _c.clear();
                        widget.onClearContext();
                      },
                    ),
                  ],
                ),
              ),
            if (_pending.isNotEmpty)
              SizedBox(
                height: 76,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.fromLTRB(
                    Space.s4,
                    Space.s2,
                    Space.s4,
                    0,
                  ),
                  children: [
                    for (final a in _pending)
                      Padding(
                        padding: const EdgeInsets.only(right: Space.s2),
                        child: Stack(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(Radii.sm),
                              child: Image.memory(
                                a.bytes,
                                width: 64,
                                height: 64,
                                fit: BoxFit.cover,
                                cacheWidth: 128,
                              ),
                            ),
                            if (a.uploaded == null && a.error == null)
                              const Positioned.fill(
                                child: Center(
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                ),
                              ),
                            if (a.error != null)
                              Positioned.fill(
                                child: Icon(
                                  Icons.error_rounded,
                                  color: p.danger,
                                  semanticLabel: 'Upload failed',
                                ),
                              ),
                            Positioned(
                              right: 0,
                              top: 0,
                              child: InkWell(
                                onTap: () => setState(() => _pending.remove(a)),
                                child: Semantics(
                                  label: 'Remove attachment',
                                  button: true,
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: p.surface4,
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(
                                      Icons.close_rounded,
                                      size: 14,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.s2,
                Space.s2,
                Space.s2,
                Space.s2,
              ),
              child: Container(
                decoration: BoxDecoration(
                  color: p.surface2,
                  borderRadius: BorderRadius.circular(Radii.lg),
                  border: Border.all(color: p.border),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    IconButton(
                      tooltip: 'Attach photo',
                      icon: const Icon(Icons.add_photo_alternate_outlined),
                      onPressed: widget.editing != null ? null : _attach,
                    ),
                    Expanded(
                      child: Focus(
                        onKeyEvent: _onKey,
                        child: TextField(
                          controller: _c,
                          focusNode: _focus,
                          onChanged: _onChanged,
                          minLines: 1,
                          maxLines: 6,
                          maxLength: 4000,
                          textCapitalization: TextCapitalization.sentences,
                          keyboardType: TextInputType.multiline,
                          onTap: () => setState(() => _emoji = false),
                          decoration: InputDecoration(
                            hintText: widget.placeholder,
                            counterText: '',
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            filled: false,
                            contentPadding: const EdgeInsets.symmetric(
                              vertical: Space.s3,
                            ),
                          ),
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Emoji',
                      icon: Icon(
                        _emoji
                            ? Icons.keyboard_rounded
                            : Icons.emoji_emotions_outlined,
                      ),
                      onPressed: () {
                        setState(() => _emoji = !_emoji);
                        if (_emoji) {
                          FocusScope.of(context).unfocus();
                        } else {
                          _focus.requestFocus();
                        }
                      },
                    ),
                    Padding(
                      padding: const EdgeInsets.all(Space.s1),
                      child: IconButton.filled(
                        tooltip: widget.editing != null ? 'Save' : 'Send',
                        icon: Icon(
                          widget.editing != null
                              ? Icons.check_rounded
                              : Icons.arrow_upward_rounded,
                        ),
                        onPressed: _canSend ? _send : null,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (_emoji)
              EmojiPicker(
                textEditingController: _c,
                onEmojiSelected: (_, _) => setState(() {}),
                config: Config(
                  height: 280,
                  checkPlatformCompatibility: true,
                  emojiViewConfig: EmojiViewConfig(
                    backgroundColor: p.surface1,
                    emojiSizeMax: 28,
                  ),
                  categoryViewConfig: CategoryViewConfig(
                    backgroundColor: p.surface1,
                    indicatorColor: p.accent,
                    iconColorSelected: p.accent,
                  ),
                  bottomActionBarConfig: const BottomActionBarConfig(
                    enabled: false,
                  ),
                  searchViewConfig: SearchViewConfig(
                    backgroundColor: p.surface1,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Bottom sheet with a full emoji picker; resolves to the chosen emoji.
Future<String?> pickEmoji(BuildContext context) => showModalBottomSheet<String>(
  context: context,
  showDragHandle: true,
  builder: (c) => SafeArea(
    child: EmojiPicker(
      onEmojiSelected: (_, e) => Navigator.of(c).pop(e.emoji),
      config: Config(
        height: 320,
        emojiViewConfig: EmojiViewConfig(
          backgroundColor: c.palette.surface1,
          emojiSizeMax: 28,
        ),
        categoryViewConfig: CategoryViewConfig(
          backgroundColor: c.palette.surface1,
          indicatorColor: c.palette.accent,
          iconColorSelected: c.palette.accent,
        ),
        bottomActionBarConfig: const BottomActionBarConfig(enabled: false),
      ),
    ),
  ),
);
