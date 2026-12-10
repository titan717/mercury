import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/ui/brand.dart';
import '../features/auth/state/auth_controller.dart';
import '../features/auth/ui/sign_in_screen.dart';
import '../features/auth/ui/sign_up_screen.dart';
import '../features/auth/ui/verify_email_screen.dart';
import '../features/profile/profile_route.dart';
import '../features/shell/home_shell.dart';

const _publicPaths = {'/signin', '/signup'};

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier<int>(0);
  ref
    ..listen(authControllerProvider, (_, _) => refresh.value++)
    ..listen(verifySkippedProvider, (_, _) => refresh.value++)
    ..listen(emailVerificationRequiredProvider, (_, _) => refresh.value++)
    ..onDispose(refresh.dispose);

  final router = GoRouter(
    initialLocation: '/splash',
    refreshListenable: refresh,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider);
      final path = state.uri.path;
      if (auth.isLoading && !auth.hasValue) {
        return path == '/splash' ? null : '/splash';
      }
      final session = auth.value;
      if (session == null) {
        return _publicPaths.contains(path) ? null : '/signin';
      }
      final needsVerify =
          ref.read(emailVerificationRequiredProvider) &&
          session.user.needsVerification &&
          !ref.read(verifySkippedProvider);
      if (needsVerify && path != '/verify') return '/verify';
      if (!needsVerify &&
          path == '/verify' &&
          !state.uri.queryParameters.containsKey('token')) {
        return '/home';
      }
      if (path == '/splash' || _publicPaths.contains(path)) return '/home';
      return null;
    },
    errorBuilder: (_, _) => const HomeShell(),
    routes: [
      GoRoute(path: '/splash', builder: (_, _) => const BrandSplash()),
      GoRoute(path: '/signin', builder: (_, _) => const SignInScreen()),
      GoRoute(path: '/signup', builder: (_, _) => const SignUpScreen()),
      GoRoute(
        path: '/verify',
        builder: (_, s) =>
            VerifyEmailScreen(token: s.uri.queryParameters['token']),
      ),
      GoRoute(path: '/home', builder: (_, _) => const HomeShell()),
      GoRoute(
        path: '/chat/:id',
        builder: (_, s) => HomeShell(chatId: s.pathParameters['id']),
      ),
      GoRoute(
        path: '/docks',
        builder: (_, _) => const HomeShell(tab: HomeTab.docks),
      ),
      GoRoute(
        path: '/dock/:id',
        builder: (_, s) =>
            HomeShell(tab: HomeTab.docks, dockId: s.pathParameters['id']),
      ),
      GoRoute(
        path: '/ai',
        builder: (_, _) => const HomeShell(tab: HomeTab.ai),
      ),
      GoRoute(
        path: '/ai/:id',
        builder: (_, s) =>
            HomeShell(tab: HomeTab.ai, chatId: s.pathParameters['id']),
      ),
      GoRoute(
        path: '/settings',
        builder: (_, _) => const HomeShell(tab: HomeTab.settings),
      ),
      GoRoute(
        path: '/profile/:id',
        builder: (c, s) => ProfileRoute(idOrUsername: s.pathParameters['id']!),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});
