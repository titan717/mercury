import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/config.dart';
import '../../../app/desktop.dart';
import '../../../app/theme/theme_mode.dart';
import '../../../app/theme/tokens.dart';
import '../../../core/providers.dart';
import '../../../core/ui/avatar.dart';
import '../../../core/ui/states.dart';
import '../../../core/update/update_check.dart';
import '../../ai/ui/ai_providers_section.dart';
import '../../auth/state/auth_controller.dart';
import '../../notifications/notification_service.dart';
import 'settings_screens.dart';

final appVersionProvider = FutureProvider<String>((ref) async {
  final i = await PackageInfo.fromPlatform();
  return '${i.version} (${i.buildNumber})';
});

Future<void> openUrl(String url) =>
    launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

class SettingsPage extends ConsumerWidget {
  const SettingsPage({super.key});

  void _push(BuildContext context, Widget w) =>
      Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => w));

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final u = ref.watch(currentUserProvider);
    final p = context.palette;
    final version = ref.watch(appVersionProvider).value ?? '';
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: ListView(
            children: [
              ListTile(
                leading: Avatar(
                  name: u?.displayName ?? u?.username ?? '',
                  url: u?.avatarUrl,
                  size: 48,
                ),
                title: Text(u?.displayName ?? u?.username ?? ''),
                subtitle: Text(
                  [
                    '@${u?.username ?? ''}',
                    if (u?.email != null) u!.email!,
                  ].join(' · '),
                ),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => _push(context, const EditProfileScreen()),
              ),
              const _Header('Account'),
              ListTile(
                leading: const Icon(Icons.person_outline_rounded),
                title: const Text('Edit profile'),
                onTap: () => _push(context, const EditProfileScreen()),
              ),
              ListTile(
                leading: const Icon(Icons.password_rounded),
                title: const Text('Change password'),
                onTap: () => _push(context, const ChangePasswordScreen()),
              ),
              if (u != null && u.email != null && !u.emailVerified)
                ListTile(
                  leading: Icon(
                    Icons.mark_email_unread_outlined,
                    color: p.warning,
                  ),
                  title: const Text('Email not verified'),
                  subtitle: const Text(
                    'Check your inbox for the verification link.',
                  ),
                  onTap: () =>
                      ref.read(authControllerProvider.notifier).reloadUser(),
                ),
              const _Header('Appearance'),
              const _ThemePicker(),
              const _Header('Notifications'),
              const _NotificationSettings(),
              const _Header('AI providers'),
              const AiProvidersSection(),
              const _Header('Privacy and safety'),
              ListTile(
                leading: const Icon(Icons.block_rounded),
                title: const Text('Blocked people'),
                onTap: () => _push(context, const BlockedUsersScreen()),
              ),
              ListTile(
                leading: const Icon(Icons.lock_outline_rounded),
                title: const Text('Encryption'),
                subtitle: const Text(
                  'DMs and private docks are end-to-end encrypted. Public docks and AI chats are not.',
                ),
              ),
              const _Header('Help'),
              ListTile(
                leading: const Icon(Icons.bug_report_outlined),
                title: const Text('Report a bug'),
                onTap: () => _push(context, const BugReportScreen()),
              ),
              ListTile(
                leading: const Icon(Icons.system_update_alt_rounded),
                title: const Text('Check for updates'),
                subtitle: Text(
                  version.isEmpty ? 'Mercury' : 'Mercury $version',
                ),
                onTap: () => runUpdateCheck(context, ref),
              ),
              const _Header('Legal'),
              ListTile(
                leading: const Icon(Icons.description_outlined),
                title: const Text('Terms of service'),
                trailing: const Icon(Icons.open_in_new_rounded, size: 18),
                onTap: () => openUrl(AppConfig.termsUrl),
              ),
              ListTile(
                leading: const Icon(Icons.privacy_tip_outlined),
                title: const Text('Privacy policy'),
                trailing: const Icon(Icons.open_in_new_rounded, size: 18),
                onTap: () => openUrl(AppConfig.privacyUrl),
              ),
              const Divider(height: Space.s8),
              ListTile(
                leading: const Icon(Icons.logout_rounded),
                title: const Text('Sign out'),
                onTap: () async {
                  final ok = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      title: const Text('Sign out?'),
                      content: const Text(
                        'Messages saved on this device are removed. They sync back when you sign in.',
                      ),
                      actions: [
                        TextButton(
                          onPressed: () => Navigator.pop(c, false),
                          child: const Text('Cancel'),
                        ),
                        FilledButton(
                          onPressed: () => Navigator.pop(c, true),
                          child: const Text('Sign out'),
                        ),
                      ],
                    ),
                  );
                  if (ok ?? false) {
                    await ref.read(authControllerProvider.notifier).signOut();
                  }
                },
              ),
              ListTile(
                leading: Icon(Icons.delete_forever_outlined, color: p.danger),
                title: Text(
                  'Delete account',
                  style: TextStyle(color: p.danger),
                ),
                subtitle: const Text('Opens account settings on the web'),
                trailing: const Icon(Icons.open_in_new_rounded, size: 18),
                onTap: () => openUrl('${AppConfig.webUrl}/settings/account'),
              ),
              const SizedBox(height: Space.s8),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> runUpdateCheck(BuildContext context, WidgetRef ref) async {
  try {
    final u = await checkForUpdate(ref.read(apiClientProvider));
    if (!context.mounted) return;
    if (!u.available) {
      toast(context, 'You’re on the latest version (${u.current}).');
      return;
    }
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(u.required ? 'Update required' : 'Update available'),
        content: Text(
          'Mercury ${u.latest} is available. You have ${u.current}.',
        ),
        actions: [
          if (u.notesUrl.isNotEmpty)
            TextButton(
              onPressed: () => openUrl(u.notesUrl),
              child: const Text('What’s new'),
            ),
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Later'),
          ),
          FilledButton(
            onPressed: () async {
              Navigator.pop(c);
              // Desktop release builds update in place through the appcast.
              if (await desktopCheckForUpdates()) return;
              await openUrl(
                u.downloadUrl.isEmpty ? AppConfig.downloadUrl : u.downloadUrl,
              );
            },
            child: Text(desktopUpdaterEnabled ? 'Update' : 'Download'),
          ),
        ],
      ),
    );
  } on Object catch (e) {
    if (context.mounted) showError(context, e);
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(Space.s4, Space.s6, Space.s4, Space.s2),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: Theme.of(context).textTheme.labelLarge
            ?.copyWith(color: context.palette.accent),
      ),
    ),
  );
}

class _ThemePicker extends ConsumerWidget {
  const _ThemePicker();
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final t = ref.watch(appThemeProvider);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Space.s4),
      child: SegmentedButton<AppTheme>(
        segments: const [
          ButtonSegment(value: AppTheme.system, label: Text('System')),
          ButtonSegment(value: AppTheme.light, label: Text('Light')),
          ButtonSegment(value: AppTheme.dark, label: Text('Dark')),
          ButtonSegment(value: AppTheme.black, label: Text('Black')),
        ],
        selected: {t},
        onSelectionChanged: (s) =>
            ref.read(appThemeProvider.notifier).set(s.first),
      ),
    );
  }
}

class _NotificationSettings extends ConsumerStatefulWidget {
  const _NotificationSettings();
  @override
  ConsumerState<_NotificationSettings> createState() =>
      _NotificationSettingsState();
}

class _NotificationSettingsState extends ConsumerState<_NotificationSettings> {
  @override
  Widget build(BuildContext context) {
    final svc = ref.watch(notificationServiceProvider);
    final prefs = svc.prefs;
    Future<void> update(void Function() f) async {
      setState(f);
      await prefs.save();
    }

    return Column(
      children: [
        SwitchListTile(
          value: prefs.enabled,
          title: const Text('Message notifications'),
          onChanged: (v) async {
            await update(() => prefs.enabled = v);
            if (v) await svc.requestPermission();
          },
        ),
        SwitchListTile(
          value: prefs.preview,
          title: const Text('Show message preview'),
          subtitle: const Text('Off shows “New message” only'),
          onChanged: prefs.enabled
              ? (v) => update(() => prefs.preview = v)
              : null,
        ),
        SwitchListTile(
          value: prefs.sound,
          title: const Text('Sound'),
          onChanged: prefs.enabled
              ? (v) => update(() => prefs.sound = v)
              : null,
        ),
        ValueListenableBuilder<PushStatus>(
          valueListenable: svc.push,
          builder: (context, s, _) => ListTile(
            leading: const Icon(Icons.notifications_active_outlined),
            title: const Text('Push'),
            subtitle: Text(switch (s) {
              PushStatus.enabled => 'On for this device',
              PushStatus.denied =>
                'Blocked in system settings. Tap to ask again.',
              PushStatus.unavailable => 'Not available in this build. You still get notified while Mercury is open.',
              PushStatus.unknown => 'Tap to allow notifications',
            }),
            onTap: s == PushStatus.enabled || s == PushStatus.unavailable
                ? null
                : svc.requestPermission,
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.s4),
          child: Text(
            'Mute a chat or set it to mentions only from the chat’s menu.',
            style: TextStyle(color: context.palette.text3),
          ),
        ),
      ],
    );
  }
}
