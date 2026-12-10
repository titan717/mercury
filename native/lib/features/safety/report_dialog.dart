import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme/tokens.dart';
import '../../core/providers.dart';
import '../../core/ui/states.dart';

const reportReasons = <String, String>{
  'spam': 'Spam or scam',
  'harassment': 'Harassment or bullying',
  'hate': 'Hate speech',
  'sexual': 'Sexual content',
  'violence': 'Violence or threats',
  'impersonation': 'Impersonation',
  'other': 'Something else',
};

/// Reports a user, message, dock or conversation. [kind] is one of
/// `user`, `message`, `dock`, `conversation`. Message content is never sent:
/// only the id, so moderators look it up server-side.
Future<void> showReportDialog(
  BuildContext context,
  WidgetRef ref, {
  required String kind,
  required String id,
  String? label,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (_) => _ReportDialog(kind: kind, id: id, label: label),
  );
  if (ok == true && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Thanks. Our team will review your report.'),
      ),
    );
  }
}

class _ReportDialog extends ConsumerStatefulWidget {
  const _ReportDialog({required this.kind, required this.id, this.label});
  final String kind;
  final String id;
  final String? label;
  @override
  ConsumerState<_ReportDialog> createState() => _ReportDialogState();
}

class _ReportDialogState extends ConsumerState<_ReportDialog> {
  String _reason = 'spam';
  final _details = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    try {
      await ref
          .read(apiClientProvider)
          .post<dynamic>(
            '/v1/reports',
            body: {
              'target_kind': widget.kind,
              'target_id': widget.id,
              'reason': _reason,
              if (_details.text.trim().isNotEmpty)
                'details': _details.text.trim(),
            },
          );
      if (mounted) Navigator.of(context).pop(true);
    } on Object catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.label == null ? 'Report' : 'Report ${widget.label}'),
      content: SizedBox(
        width: 420,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              RadioGroup<String>(
                groupValue: _reason,
                onChanged: (v) => setState(() => _reason = v ?? _reason),
                child: Column(
                  children: [
                    for (final e in reportReasons.entries)
                      RadioListTile<String>(
                        value: e.key,
                        title: Text(e.value),
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                      ),
                  ],
                ),
              ),
              const SizedBox(height: Space.s2),
              TextField(
                controller: _details,
                maxLines: 3,
                maxLength: 1000,
                decoration: const InputDecoration(
                  hintText: 'Anything else we should know? (optional)',
                ),
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _busy ? null : () => Navigator.of(context).pop(false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: Text(_busy ? 'Sending…' : 'Send report'),
        ),
      ],
    );
  }
}

/// Blocks or unblocks a user after confirmation. Returns the new state, or
/// null when cancelled or failed.
Future<bool?> confirmBlock(
  BuildContext context,
  WidgetRef ref, {
  required String userId,
  required String name,
  bool unblock = false,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(unblock ? 'Unblock $name?' : 'Block $name?'),
      content: Text(
        unblock ? 'They will be able to message you again.' : 'They won’t be able to message you or add you as a friend. They won’t be told you blocked them.',
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(c).pop(false),
          child: const Text('Cancel'),
        ),
        FilledButton(
          onPressed: () => Navigator.of(c).pop(true),
          child: Text(unblock ? 'Unblock' : 'Block'),
        ),
      ],
    ),
  );
  if (ok != true) return null;
  try {
    final api = ref.read(apiClientProvider);
    if (unblock) {
      await api.delete<dynamic>('/v1/blocks/$userId');
    } else {
      await api.post<dynamic>('/v1/blocks', body: {'user_id': userId});
    }
    ref.invalidate(blockedUsersProvider);
    return !unblock;
  } on Object catch (e) {
    if (context.mounted) showError(context, e);
    return null;
  }
}

final blockedUsersProvider = FutureProvider.autoDispose<Set<String>>((
  ref,
) async {
  final r = await ref
      .read(apiClientProvider)
      .get<Map<String, dynamic>>('/v1/blocks');
  return {
    for (final b
        in (r['blocks'] as List? ?? const []).whereType<Map<String, dynamic>>())
      if (b['user'] case {'id': final String id}) id,
  };
});
