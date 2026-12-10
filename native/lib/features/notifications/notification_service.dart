import 'dart:async';
import 'dart:io' show Platform;

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/log/app_log.dart';
import '../../core/models/message.dart';
import '../../core/providers.dart';
import '../chats/state/chat_list.dart';
import '../chats/state/chat_session.dart';

/// The chat currently on screen (set by ChatPage), so we don't notify for it.
final activeChatProvider = NotifierProvider<ActiveChat, String?>(
  ActiveChat.new,
);

class ActiveChat extends Notifier<String?> {
  @override
  String? build() => null;
  void set(String? id) => state = id;
  void clear(String id) {
    if (state == id) state = null;
  }
}

/// Device-level notification preferences (shared_preferences).
class NotificationPrefs {
  static const _enabled = 'notif.enabled';
  static const _preview = 'notif.preview';
  static const _sound = 'notif.sound';

  bool enabled = true;
  bool preview = true;
  bool sound = true;

  Future<void> load() async {
    final p = await SharedPreferences.getInstance();
    enabled = p.getBool(_enabled) ?? true;
    preview = p.getBool(_preview) ?? true;
    sound = p.getBool(_sound) ?? true;
  }

  Future<void> save() async {
    final p = await SharedPreferences.getInstance();
    await p.setBool(_enabled, enabled);
    await p.setBool(_preview, preview);
    await p.setBool(_sound, sound);
  }
}

enum PushStatus { unknown, unavailable, denied, enabled }

bool get _isMobile => !kIsWeb && (Platform.isAndroid || Platform.isIOS);
bool get _isDesktop =>
    !kIsWeb && (Platform.isWindows || Platform.isMacOS || Platform.isLinux);

/// Local notifications on every platform plus FCM push on Android/iOS.
///
/// Push is optional: without `google-services.json` /
/// `GoogleService-Info.plist`, Firebase fails to initialise and the app runs
/// with live (in-app and desktop) notifications only.
/// Message content is never sent anywhere from here; previews are rendered
/// on-device only.
class NotificationService {
  NotificationService(this.ref);

  final Ref ref;
  final prefs = NotificationPrefs();
  final _local = FlutterLocalNotificationsPlugin();
  final push = ValueNotifier<PushStatus>(PushStatus.unknown);
  bool _localReady = false;
  bool _focused = true;
  String? _token;
  StreamSubscription<dynamic>? _incomingSub;
  final _subs = <StreamSubscription<dynamic>>[];
  AppLifecycleListener? _life;
  void Function(String location)? onOpen;
  String? _pendingOpen;

  static const _channelId = 'messages';

  Future<void> init() async {
    await prefs.load();
    _life = AppLifecycleListener(
      onResume: () => _focused = true,
      onInactive: () => _focused = false,
      onHide: () => _focused = false,
      onPause: () => _focused = false,
      onShow: () => _focused = true,
    );
    await _initLocal();
    if (_isMobile) unawaited(_initPush());
  }

  Future<void> _initLocal() async {
    try {
      const darwin = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      await _local.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('@mipmap/ic_launcher'),
          iOS: darwin,
          macOS: darwin,
          linux: LinuxInitializationSettings(defaultActionName: 'Open'),
          windows: WindowsInitializationSettings(
            appName: 'Mercury',
            appUserModelId: 'Mercury.Mercury.Desktop',
            guid: 'a8e1c5b2-6f4d-4b1e-9c3a-2d7f0e5b8c41',
          ),
        ),
        onDidReceiveNotificationResponse: (r) => _open(r.payload),
      );
      final android = _local
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await android?.createNotificationChannel(
        const AndroidNotificationChannel(
          _channelId,
          'Messages',
          description: 'New messages and mentions',
          importance: Importance.high,
        ),
      );
      final launch = await _local.getNotificationAppLaunchDetails();
      if (launch?.didNotificationLaunchApp ?? false) {
        _open(launch!.notificationResponse?.payload);
      }
      _localReady = true;
    } on Object catch (e) {
      AppLog.warn('notify', 'local notifications unavailable: $e');
    }
  }

  /// Asks the OS for permission (Android 13+, iOS, macOS).
  Future<bool> requestPermission() async {
    try {
      if (!kIsWeb && Platform.isAndroid) {
        final a = _local
            .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin
            >();
        return await a?.requestNotificationsPermission() ?? true;
      }
      if (!kIsWeb && Platform.isIOS) {
        final i = _local
            .resolvePlatformSpecificImplementation<
              IOSFlutterLocalNotificationsPlugin
            >();
        return await i?.requestPermissions(
              alert: true,
              badge: true,
              sound: true,
            ) ??
            false;
      }
      if (!kIsWeb && Platform.isMacOS) {
        final m = _local
            .resolvePlatformSpecificImplementation<
              MacOSFlutterLocalNotificationsPlugin
            >();
        return await m?.requestPermissions(
              alert: true,
              badge: true,
              sound: true,
            ) ??
            false;
      }
    } on Object catch (e) {
      AppLog.warn('notify', 'permission request failed: $e');
    }
    return true;
  }

  Future<void> _initPush() async {
    try {
      await Firebase.initializeApp();
    } on Object catch (e) {
      AppLog.info('notify', 'push off (no Firebase config): $e');
      push.value = PushStatus.unavailable;
      return;
    }
    try {
      final fm = FirebaseMessaging.instance;
      final perm = await fm.requestPermission();
      if (perm.authorizationStatus == AuthorizationStatus.denied) {
        push.value = PushStatus.denied;
        return;
      }
      await requestPermission();
      final initial = await fm.getInitialMessage();
      if (initial != null) _openData(initial.data);
      _subs
        ..add(
          FirebaseMessaging.onMessageOpenedApp.listen((m) => _openData(m.data)),
        )
        ..add(
          // Server sends with FCM HTTP v1 `token`; the newer FID API isn't wired server-side yet.
          // ignore: deprecated_member_use
          fm.onTokenRefresh.listen((t) => unawaited(_register(t))),
        );
      // ignore: deprecated_member_use
      final t = await fm.getToken();
      if (t != null) await _register(t);
      push.value = PushStatus.enabled;
    } on Object catch (e) {
      AppLog.warn('notify', 'push setup failed: $e');
      push.value = PushStatus.unavailable;
    }
  }

  Future<void> _register(String token) async {
    _token = token;
    final api = ref.read(apiClientProvider);
    try {
      await api.post<dynamic>(
        '/v1/devices/push',
        body: {'token': token, 'platform': Platform.isIOS ? 'ios' : 'android'},
      );
    } on Object catch (e) {
      AppLog.warn('notify', 'push register failed: $e');
    }
  }

  /// Removes this device's push token from the server (sign-out).
  Future<void> unregister() async {
    final t = _token;
    if (t == null) return;
    _token = null;
    await ref
        .read(apiClientProvider)
        .delete<dynamic>('/v1/devices/push', body: {'token': t});
    try {
      // ignore: deprecated_member_use
      await FirebaseMessaging.instance.deleteToken();
    } on Object {
      // Ignore.
    }
  }

  /// Starts watching live messages for [session].
  void attach(ChatSession session) {
    _incomingSub?.cancel();
    _incomingSub = session.sync.incoming.listen(
      (m) => unawaited(_onIncoming(session, m)),
    );
  }

  void detach() {
    _incomingSub?.cancel();
    _incomingSub = null;
  }

  Future<void> _onIncoming(ChatSession s, MessageView m) async {
    if (!_localReady || !prefs.enabled) return;
    final chatId = m.conversationId;
    final active = ref.read(activeChatProvider);
    if (_focused && active == chatId) return;
    // In the background on phones, FCM delivers (and the server dedupes by tag).
    if (_isMobile && !_focused && push.value == PushStatus.enabled) return;
    final chat = await s.store.chat(chatId);
    if (chat == null) return;
    final row = await s.store.message(m.id);
    final body = row?.body == null
        ? const MessageBody()
        : MessageBody.fromCache(row!.body!);
    final me = await s.store.user(s.userId);
    final mentioned =
        body.mentions.contains(s.userId) ||
        (me != null &&
            body.text.toLowerCase().contains('@${me.username.toLowerCase()}'));
    if (!shouldNotify(chat.notifyMode, mentioned: mentioned)) return;
    final sender = await s.store.user(m.senderId);
    final who = sender == null ? 'Someone' : displayName(sender);
    final where = chat.kind == 'dm'
        ? who
        : '$who in ${chat.kind == 'channel' ? '#' : ''}${chat.title ?? 'a chat'}';
    final text = !prefs.preview || body.state != BodyState.ok
        ? 'New message'
        : (body.preview.isEmpty ? 'New message' : body.preview);
    await showChatNotification(chatId: chatId, title: where, body: text);
  }

  Future<void> showChatNotification({
    required String chatId,
    required String title,
    required String body,
  }) async {
    if (!_localReady) return;
    try {
      await _local.show(
        id: chatId.hashCode & 0x7fffffff,
        title: title,
        body: body,
        payload: '/chat/$chatId',
        notificationDetails: NotificationDetails(
          android: AndroidNotificationDetails(
            _channelId,
            'Messages',
            importance: Importance.high,
            priority: Priority.high,
            tag: chatId,
            playSound: prefs.sound,
          ),
          iOS: DarwinNotificationDetails(
            threadIdentifier: chatId,
            presentSound: prefs.sound,
          ),
          macOS: DarwinNotificationDetails(
            threadIdentifier: chatId,
            presentSound: prefs.sound,
          ),
        ),
      );
    } on Object catch (e) {
      AppLog.warn('notify', 'show failed: $e');
    }
  }

  /// Clears notifications for a chat once it's read.
  Future<void> clearChat(String chatId) async {
    if (!_localReady) return;
    try {
      await _local.cancel(id: chatId.hashCode & 0x7fffffff, tag: chatId);
    } on Object {
      // Ignore.
    }
  }

  void _openData(Map<String, dynamic> data) {
    final id = data['conversation_id'];
    if (id is String && id.isNotEmpty) _open('/chat/$id');
  }

  void _open(String? location) {
    if (location == null || !location.startsWith('/')) return;
    final cb = onOpen;
    if (cb == null) {
      _pendingOpen = location;
    } else {
      cb(location);
    }
  }

  /// Sets the navigation callback and replays a tap that launched the app.
  void setOpenHandler(void Function(String location) cb) {
    onOpen = cb;
    final p = _pendingOpen;
    _pendingOpen = null;
    if (p != null) cb(p);
  }

  bool get desktop => _isDesktop;

  void dispose() {
    detach();
    for (final s in _subs) {
      s.cancel();
    }
    _life?.dispose();
    push.dispose();
  }
}

/// all → always; mentions → only when mentioned; mute → never.
bool shouldNotify(String mode, {required bool mentioned}) => switch (mode) {
  'mute' => false,
  'mentions' => mentioned,
  _ => true,
};

final notificationServiceProvider = Provider<NotificationService>((ref) {
  final s = NotificationService(ref);
  final hooks = ref.read(signOutHooksProvider);
  hooks.add(s.unregister);
  ref.onDispose(() {
    hooks.remove(s.unregister);
    s.dispose();
  });
  return s;
});

/// Keeps the service attached to the current chat session.
final notificationBindingProvider = Provider<void>((ref) {
  final svc = ref.watch(notificationServiceProvider);
  final session = ref.watch(chatSessionProvider);
  if (session == null) {
    svc.detach();
  } else {
    svc.attach(session);
  }
});
