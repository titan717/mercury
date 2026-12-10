import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../../../core/providers.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/states.dart';
import '../../auth/state/auth_controller.dart';
import '../../chats/state/chat_session.dart';
import '../../safety/report_dialog.dart';
import '../state/bug_report.dart';

void toast(BuildContext context, String msg) =>
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));

/* ---------------- Edit profile ---------------- */

class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});
  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  late final _name = TextEditingController(
    text: ref.read(currentUserProvider)?.displayName ?? '',
  );
  late final _about = TextEditingController(
    text: ref.read(currentUserProvider)?.about ?? '',
  );
  late final _status = TextEditingController(
    text: ref.read(currentUserProvider)?.status ?? '',
  );
  bool _saving = false;

  @override
  void dispose() {
    _name.dispose();
    _about.dispose();
    _status.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_name.text.trim().isEmpty) {
      toast(context, 'Display name can’t be empty.');
      return;
    }
    setState(() => _saving = true);
    try {
      await ref
          .read(apiClientProvider)
          .patch<dynamic>(
            '/v1/me',
            body: {
              'display_name': _name.text.trim(),
              'about': _about.text,
              'status': _status.text.trim(),
            },
          );
      await ref.read(authControllerProvider.notifier).reloadUser();
      if (mounted) {
        toast(context, 'Profile saved');
        Navigator.of(context).pop();
      }
    } on Object catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final u = ref.watch(currentUserProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Edit profile'),
        actions: [
          TextButton(
            onPressed: _saving ? null : _save,
            child: const Text('Save'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(Space.s4),
        children: [
          Center(
            child: Avatar(
              name: u?.displayName ?? u?.username ?? '',
              url: u?.avatarUrl,
              size: 72,
            ),
          ),
          const SizedBox(height: Space.s2),
          Center(
            child: Text(
              '@${u?.username ?? ''}',
              style: TextStyle(color: context.palette.text3),
            ),
          ),
          const SizedBox(height: Space.s6),
          TextField(
            controller: _name,
            maxLength: 48,
            decoration: const InputDecoration(labelText: 'Display name'),
          ),
          const SizedBox(height: Space.s3),
          TextField(
            controller: _status,
            maxLength: 80,
            decoration: const InputDecoration(labelText: 'Status'),
          ),
          const SizedBox(height: Space.s3),
          TextField(
            controller: _about,
            maxLength: 280,
            minLines: 3,
            maxLines: 6,
            decoration: const InputDecoration(labelText: 'About'),
          ),
        ],
      ),
    );
  }
}

/* ---------------- Change password ---------------- */

class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});
  @override
  ConsumerState<ChangePasswordScreen> createState() =>
      _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends ConsumerState<ChangePasswordScreen> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (_next.text.length < 8) {
      setState(() => _error = 'Use at least 8 characters.');
      return;
    }
    if (_next.text != _confirm.text) {
      setState(() => _error = 'The new passwords don’t match.');
      return;
    }
    setState(() => _busy = true);
    try {
      await ref
          .read(apiClientProvider)
          .post<dynamic>(
            '/v1/auth/change-password',
            body: {
              'current_password': _current.text,
              'new_password': _next.text,
            },
          );
      if (mounted) {
        toast(context, 'Password changed. Other devices were signed out.');
        Navigator.of(context).pop();
      }
    } on Object catch (e) {
      final err = ApiError.from(e);
      setState(
        () => _error = err.isUnauthorized
            ? 'Current password is wrong.'
            : err.message,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Change password')),
    body: ListView(
      padding: const EdgeInsets.all(Space.s4),
      children: [
        TextField(
          controller: _current,
          obscureText: true,
          autofillHints: const [AutofillHints.password],
          decoration: const InputDecoration(labelText: 'Current password'),
        ),
        const SizedBox(height: Space.s3),
        TextField(
          controller: _next,
          obscureText: true,
          autofillHints: const [AutofillHints.newPassword],
          decoration: const InputDecoration(labelText: 'New password'),
        ),
        const SizedBox(height: Space.s3),
        TextField(
          controller: _confirm,
          obscureText: true,
          decoration: const InputDecoration(labelText: 'Confirm new password'),
          onSubmitted: (_) => _submit(),
        ),
        if (_error != null) ...[
          const SizedBox(height: Space.s3),
          Text(_error!, style: TextStyle(color: context.palette.danger)),
        ],
        const SizedBox(height: Space.s4),
        Text(
          'Your encryption keys stay the same. Other signed-in devices are signed out.',
          style: TextStyle(color: context.palette.text3),
        ),
        const SizedBox(height: Space.s4),
        FilledButton(
          onPressed: _busy ? null : _submit,
          child: const Text('Change password'),
        ),
      ],
    ),
  );
}

/* ---------------- Blocked users ---------------- */

class BlockedUser {
  const BlockedUser(this.id, this.name, this.username, this.avatarUrl);
  final String id;
  final String name;
  final String username;
  final String? avatarUrl;
}

final blockedListProvider = FutureProvider.autoDispose<List<BlockedUser>>((
  ref,
) async {
  final r = await ref
      .read(apiClientProvider)
      .get<Map<String, dynamic>>('/v1/blocks');
  return [
    for (final b
        in (r['blocks'] as List? ?? const []).whereType<Map<String, dynamic>>())
      if (b['user'] case final Map<String, dynamic> u)
        BlockedUser(
          u['id'] as String,
          (u['display_name'] as String?) ??
              (u['username'] as String?) ??
              'User',
          (u['username'] as String?) ?? '',
          u['avatar_url'] as String?,
        ),
  ];
});

class BlockedUsersScreen extends ConsumerWidget {
  const BlockedUsersScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ref.watch(blockedListProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Blocked people')),
      body: list.when(
        loading: () => const SkeletonList(),
        error: (e, _) => ErrorRetry(
          error: e,
          onRetry: () => ref.invalidate(blockedListProvider),
        ),
        data: (users) => users.isEmpty
            ? const EmptyState(
                icon: Icons.block_rounded,
                title: 'No one is blocked',
                body: 'People you block can’t message you or see when you’re online.',
              )
            : ListView.builder(
                itemCount: users.length,
                itemBuilder: (_, i) {
                  final u = users[i];
                  return ListTile(
                    leading: Avatar(name: u.name, url: u.avatarUrl),
                    title: Text(u.name),
                    subtitle: Text('@${u.username}'),
                    trailing: TextButton(
                      onPressed: () async {
                        final r = await confirmBlock(
                          context,
                          ref,
                          userId: u.id,
                          name: u.name,
                          unblock: true,
                        );
                        if (r != null) ref.invalidate(blockedListProvider);
                      },
                      child: const Text('Unblock'),
                    ),
                  );
                },
              ),
      ),
    );
  }
}

/* ---------------- Bug report ---------------- */

class BugReportScreen extends ConsumerStatefulWidget {
  const BugReportScreen({super.key});
  @override
  ConsumerState<BugReportScreen> createState() => _BugReportScreenState();
}

class _BugReportScreenState extends ConsumerState<BugReportScreen> {
  final _text = TextEditingController();
  bool _includeLog = true;
  XFile? _shot;
  bool _sending = false;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final f = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 80,
      maxWidth: 2000,
    );
    if (f != null) setState(() => _shot = f);
  }

  Future<void> _send() async {
    final d = _text.text.trim();
    if (d.length < 3) {
      toast(context, 'Tell us a little more (at least 3 characters).');
      return;
    }
    setState(() => _sending = true);
    try {
      String? shotId;
      final shot = _shot;
      final session = ref.read(chatSessionProvider);
      if (shot != null && session != null) {
        final bytes = await shot.readAsBytes();
        final att = await session.upload(
          bytes,
          shot.name,
          shot.mimeType ?? 'image/png',
        );
        shotId = att.id;
      }
      await sendBugReport(
        ref.read(apiClientProvider),
        description: d,
        includeLog: _includeLog,
        screenshotId: shotId,
      );
      if (mounted) {
        toast(context, 'Thanks. Your report was sent.');
        Navigator.of(context).pop();
      }
    } on Object catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Scaffold(
      appBar: AppBar(title: const Text('Report a bug')),
      body: ListView(
        padding: const EdgeInsets.all(Space.s4),
        children: [
          TextField(
            controller: _text,
            autofocus: true,
            minLines: 5,
            maxLines: 12,
            maxLength: 4000,
            decoration: const InputDecoration(
              labelText: 'What went wrong?',
              hintText: 'What you did, what you expected, what happened.',
            ),
          ),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: _includeLog,
            onChanged: (v) => setState(() => _includeLog = v),
            title: const Text('Include recent error log'),
            subtitle: const Text(
              'Technical events only. Never message text or keys.',
            ),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.image_outlined),
            title: Text(
              _shot == null ? 'Attach a screenshot (optional)' : _shot!.name,
            ),
            subtitle: _shot == null
                ? null
                : const Text('Counts toward your 5 uploads per hour'),
            trailing: _shot == null
                ? null
                : IconButton(
                    tooltip: 'Remove screenshot',
                    onPressed: () => setState(() => _shot = null),
                    icon: const Icon(Icons.close_rounded),
                  ),
            onTap: _pick,
          ),
          const SizedBox(height: Space.s2),
          Text(
            'We send the app version, platform, OS version and device model with your report. Message content is never included.',
            style: TextStyle(color: p.text3),
          ),
          const SizedBox(height: Space.s4),
          FilledButton(
            onPressed: _sending ? null : _send,
            child: _sending
                ? const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Send report'),
          ),
        ],
      ),
    );
  }
}
