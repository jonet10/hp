import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:haiti_premiere_app/utils/theme.dart';
import 'package:haiti_premiere_app/providers/auth_provider.dart';
import 'package:haiti_premiere_app/screens/home_screen.dart';
import 'package:haiti_premiere_app/screens/login_screen.dart';
import 'package:haiti_premiere_app/services/supabase_service.dart';

/// Point d'entrée de l'application Haïti Première.
///
/// Les identifiants Supabase sont injectés au moment de la compilation :
///   flutter run --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_ANON_KEY=...
///
/// Seule la clé `anon` (publique) est utilisée ici. La clé `service_role`
/// ne doit JAMAIS être intégrée à l'application mobile.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  const supabaseUrl = String.fromEnvironment('SUPABASE_URL', defaultValue: '');
  const supabaseKey = String.fromEnvironment('SUPABASE_KEY', defaultValue: '');

  if (supabaseUrl.isEmpty || supabaseKey.isEmpty) {
    // Mode dégradé : l'application démarre même sans configuration,
    // mais les écrans liés aux données affichent un état de configuration requis.
    debugPrint('⚠️  SUPABASE_URL / SUPABASE_KEY non configurés (--dart-define).');
  }

  await Supabase.initialize(url: supabaseUrl, publishableKey: supabaseKey);

  runApp(const HaitiPremiereApp());
}

class HaitiPremiereApp extends StatelessWidget {
  const HaitiPremiereApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
      ],
      child: Consumer<AuthProvider>(
        builder: (context, auth, _) {
          return MaterialApp(
            title: 'Haïti Première',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: ThemeMode.system,
            home: const AppRouter(),
          );
        },
      ),
    );
  }
}

class AppRouter extends StatelessWidget {
  const AppRouter({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<bool>(
      stream: SupabaseService().authStateChanges,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }
        final isAuthenticated = snapshot.data == true;
        return isAuthenticated ? const HomeScreen() : const LoginScreen();
      },
    );
  }
}
