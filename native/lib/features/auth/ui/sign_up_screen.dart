import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/config.dart';
import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../state/auth_controller.dart';
import 'auth_widgets.dart';
import 'sign_in_screen.dart';

final _usernameRe = RegExp(r'^[a-z0-9_.]{3,32}$');
final _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

class SignUpScreen extends ConsumerStatefulWidget {
  const SignUpScreen({super.key});
  @override
  ConsumerState<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends ConsumerState<SignUpScreen> {
  final _name = TextEditingController();
  final _user = TextEditingController();
  final _email = TextEditingController();
  final _pw = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool _tos = false;
  bool _busy = false;
  bool _google = false;
  bool _obscure = true;
  String? _error;
  bool? _available;
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    for (final c in [_name, _user, _email, _pw]) {
      c.dispose();
    }
    super.dispose();
  }

  void _checkUsername(String v) {
    _debounce?.cancel();
    setState(() => _available = null);
    final u = v.trim().toLowerCase();
    if (!_usernameRe.hasMatch(u)) return;
    _debounce = Timer(const Duration(milliseconds: 400), () async {
      try {
        final ok = await ref.read(authRepositoryProvider).usernameAvailable(u);
        if (mounted && _user.text.trim().toLowerCase() == u) {
          setState(() => _available = ok);
        }
      } on Object {
        // Server will check again on submit.
      }
    });
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    if (!_tos) {
      setState(
        () => _error = 'Please accept the Terms of Service and Privacy Policy.',
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref
          .read(authControllerProvider.notifier)
          .signup(
            username: _user.text.trim().toLowerCase(),
            password: _pw.text,
            email: _email.text,
            displayName: _name.text,
          );
    } on Object catch (e) {
      if (mounted) setState(() => _error = ApiError.from(e).message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _withGoogle() async {
    setState(() {
      _google = true;
      _error = null;
    });
    try {
      await ref.read(authControllerProvider.notifier).signInWithGoogle();
    } on Object catch (e) {
      if (mounted) setState(() => _error = ApiError.from(e).message);
    } finally {
      if (mounted) setState(() => _google = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final google = ref.watch(googleAvailableProvider).value ?? false;
    return AuthScaffold(
      title: 'Create your account',
      subtitle: 'DMs and private docks are end-to-end encrypted.',
      leading: BackButton(onPressed: () => context.go('/signin')),
      children: [
        InlineError(_error),
        if (google) ...[
          GoogleButton(onPressed: _withGoogle, busy: _google),
          const OrDivider(),
        ],
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _name,
                autofillHints: const [AutofillHints.name],
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'Display name (optional)',
                ),
                validator: (v) => (v != null && v.length > 48)
                    ? 'Keep it under 48 characters'
                    : null,
              ),
              const SizedBox(height: Space.s3),
              TextFormField(
                controller: _user,
                autofillHints: const [AutofillHints.newUsername],
                textInputAction: TextInputAction.next,
                autocorrect: false,
                onChanged: _checkUsername,
                decoration: InputDecoration(
                  labelText: 'Username',
                  prefixText: '@',
                  helperText: _available == null
                      ? 'Lowercase letters, numbers, _ and .'
                      : (_available! ? 'Available' : null),
                  errorText: _available == false
                      ? 'That username is taken'
                      : null,
                  suffixIcon: _available == true
                      ? Icon(Icons.check_circle_rounded, color: p.success)
                      : null,
                ),
                validator: (v) =>
                    _usernameRe.hasMatch((v ?? '').trim().toLowerCase())
                    ? null
                    : '3–32 characters: letters, numbers, _ or .',
              ),
              const SizedBox(height: Space.s3),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
                textInputAction: TextInputAction.next,
                autocorrect: false,
                decoration: const InputDecoration(
                  labelText: 'Email',
                  helperText: 'We’ll send a link to verify it.',
                ),
                validator: (v) => _emailRe.hasMatch((v ?? '').trim())
                    ? null
                    : 'Enter a valid email',
              ),
              const SizedBox(height: Space.s3),
              TextFormField(
                controller: _pw,
                obscureText: _obscure,
                autofillHints: const [AutofillHints.newPassword],
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  labelText: 'Password',
                  helperText: 'At least 8 characters. It also protects your encryption key.',
                  suffixIcon: IconButton(
                    tooltip: _obscure ? 'Show password' : 'Hide password',
                    icon: Icon(
                      _obscure
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
                validator: (v) =>
                    (v ?? '').length < 8 ? 'Use at least 8 characters' : null,
              ),
            ],
          ),
        ),
        const SizedBox(height: Space.s3),
        CheckboxListTile(
          value: _tos,
          onChanged: (v) => setState(() => _tos = v ?? false),
          controlAffinity: ListTileControlAffinity.leading,
          contentPadding: EdgeInsets.zero,
          title: Text.rich(
            TextSpan(
              text: 'I agree to the ',
              style: TextStyle(color: p.text2, fontSize: 14),
              children: [
                TextSpan(
                  text: 'Terms of Service',
                  style: TextStyle(color: p.accent),
                  recognizer: TapGestureRecognizer()
                    ..onTap = () => openExternal(AppConfig.termsUrl),
                ),
                const TextSpan(text: ' and '),
                TextSpan(
                  text: 'Privacy Policy',
                  style: TextStyle(color: p.accent),
                  recognizer: TapGestureRecognizer()
                    ..onTap = () => openExternal(AppConfig.privacyUrl),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: Space.s3),
        BusyButton(label: 'Create account', onPressed: _submit, busy: _busy),
        const SizedBox(height: Space.s4),
        Center(
          child: TextButton(
            onPressed: () => context.go('/signin'),
            child: const Text('I already have an account'),
          ),
        ),
      ],
    );
  }
}
