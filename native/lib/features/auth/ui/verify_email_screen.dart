import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../state/auth_controller.dart';
import 'auth_widgets.dart';

/// Lets the user skip verification for this app run.
final verifySkippedProvider = NotifierProvider<VerifySkipped, bool>(
  VerifySkipped.new,
);

class VerifySkipped extends Notifier<bool> {
  @override
  bool build() => false;
  void skip() => state = true;
}

class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({super.key, this.token});
  final String? token;
  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen>
    with WidgetsBindingObserver {
  final _code = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _info;
  int _cooldown = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final t = widget.token;
    if (t != null && t.isNotEmpty) {
      _code.text = t;
      WidgetsBinding.instance.addPostFrameCallback((_) => _verify());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  // Coming back from the mail app: check whether the link was opened on the web.
  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed) _refresh(silent: true);
  }

  Future<void> _refresh({bool silent = false}) async {
    try {
      await ref.read(authControllerProvider.notifier).reloadUser();
      final u = ref.read(currentUserProvider);
      if (!silent && mounted && u != null && u.needsVerification) {
        setState(
          () => _info =
              'Not verified yet. Open the link in the email, then try again.',
        );
      }
    } on Object catch (e) {
      if (!silent && mounted) setState(() => _error = ApiError.from(e).message);
    }
  }

  Future<void> _verify() async {
    var token = _code.text.trim();
    final m = RegExp(r'token=([^&\s]+)').firstMatch(token);
    if (m != null) token = Uri.decodeComponent(m.group(1)!);
    if (token.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      await ref.read(authControllerProvider.notifier).verifyEmail(token);
    } on Object catch (e) {
      if (mounted) setState(() => _error = ApiError.from(e).message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    setState(() {
      _error = null;
      _info = null;
    });
    try {
      await ref.read(authRepositoryProvider).resendVerification();
      if (!mounted) return;
      setState(() {
        _info = 'Sent. Check your inbox and spam folder.';
        _cooldown = 60;
      });
      _timer?.cancel();
      _timer = Timer.periodic(const Duration(seconds: 1), (t) {
        if (!mounted || _cooldown <= 1) {
          t.cancel();
          if (mounted) setState(() => _cooldown = 0);
          return;
        }
        setState(() => _cooldown--);
      });
    } on Object catch (e) {
      if (mounted) setState(() => _error = ApiError.from(e).message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final user = ref.watch(currentUserProvider);
    return AuthScaffold(
      title: 'Verify your email',
      subtitle:
          'We sent a link to ${user?.email ?? 'your email'}. Open it on this device, or paste the link here.',
      children: [
        InlineError(_error),
        if (_info != null)
          Padding(
            padding: const EdgeInsets.only(bottom: Space.s4),
            child: Text(_info!, style: TextStyle(color: p.text2)),
          ),
        TextField(
          controller: _code,
          autocorrect: false,
          decoration: const InputDecoration(
            labelText: 'Verification link or code',
          ),
          onSubmitted: (_) => _verify(),
        ),
        const SizedBox(height: Space.s4),
        BusyButton(label: 'Verify', onPressed: _verify, busy: _busy),
        const SizedBox(height: Space.s3),
        OutlinedButton(
          onPressed: _refresh,
          child: const Text('I opened the link'),
        ),
        const SizedBox(height: Space.s3),
        TextButton(
          onPressed: _cooldown > 0 ? null : _resend,
          child: Text(
            _cooldown > 0 ? 'Resend in ${_cooldown}s' : 'Resend email',
          ),
        ),
        const SizedBox(height: Space.s6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            TextButton(
              onPressed: () =>
                  ref.read(authControllerProvider.notifier).signOut(),
              child: Text('Sign out', style: TextStyle(color: p.text2)),
            ),
            TextButton(
              onPressed: () => ref.read(verifySkippedProvider.notifier).skip(),
              child: const Text('Do this later'),
            ),
          ],
        ),
      ],
    );
  }
}
