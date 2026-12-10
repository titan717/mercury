import 'package:flutter/gestures.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../app/config.dart';
import '../../../app/theme/tokens.dart';
import '../../../core/api/api_error.dart';
import '../state/auth_controller.dart';
import 'auth_widgets.dart';

final googleAvailableProvider = FutureProvider<bool>(
  (ref) => ref.watch(googleSignInProvider).available(),
);

class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});
  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _id = TextEditingController();
  final _pw = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool _busy = false;
  bool _google = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _id.dispose();
    _pw.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(authControllerProvider.notifier).login(_id.text, _pw.text);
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
      title: 'Welcome back',
      subtitle: 'Sign in to pick up your chats where you left off.',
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
                controller: _id,
                autofillHints: const [
                  AutofillHints.username,
                  AutofillHints.email,
                ],
                textInputAction: TextInputAction.next,
                autocorrect: false,
                decoration: const InputDecoration(
                  labelText: 'Username or email',
                ),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Enter your username or email'
                    : null,
              ),
              const SizedBox(height: Space.s3),
              TextFormField(
                controller: _pw,
                obscureText: _obscure,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submit(),
                decoration: InputDecoration(
                  labelText: 'Password',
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
                    (v == null || v.isEmpty) ? 'Enter your password' : null,
              ),
            ],
          ),
        ),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: () => openExternal(AppConfig.forgotUrl),
            child: const Text('Forgot password?'),
          ),
        ),
        const SizedBox(height: Space.s2),
        BusyButton(label: 'Sign in', onPressed: _submit, busy: _busy),
        const SizedBox(height: Space.s5),
        Center(
          child: Text.rich(
            TextSpan(
              text: 'New to Mercury? ',
              style: TextStyle(color: p.text2),
              children: [
                TextSpan(
                  text: 'Create an account',
                  style: TextStyle(
                    color: p.accent,
                    fontWeight: FontWeight.w600,
                  ),
                  recognizer: TapGestureRecognizer()
                    ..onTap = () => context.go('/signup'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
