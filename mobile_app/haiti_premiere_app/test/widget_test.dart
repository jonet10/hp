// Test widget de base — Haïti Première.
//
// Vérifie que l'application démarre et affiche l'écran de connexion
// lorsqu'aucun utilisateur n'est authentifié.

import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:haiti_premiere_app/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    // Initialisation avec des identifiants de test (aucune donnée réelle).
    await Supabase.initialize(url: 'https://test.local', publishableKey: 'test-key');
  });

  testWidgets('Affiche l\'écran de connexion quand non authentifié', (WidgetTester tester) async {
    await tester.pumpWidget(const HaitiPremiereApp());
    // Laisse le stream d'authentification émettre son état initial.
    await tester.pumpAndSettle(const Duration(seconds: 2));

    expect(find.text('Haïti Première'), findsOneWidget);
    expect(find.text('Connexion'), findsOneWidget);
    expect(find.text('Se connecter'), findsOneWidget);
  });
}
