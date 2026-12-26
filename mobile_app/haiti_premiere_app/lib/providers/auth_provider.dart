import 'package:flutter/material.dart';
import '../services/supabase_service.dart';
import '../models/user.dart';

class AuthProvider extends ChangeNotifier {
  AppUser? _user;
  bool _loading = true;
  String? _error;

  AppUser? get user => _user;
  bool get loading => _loading;
  String? get error => _error;
  bool get isAuthenticated => _user != null;

  AuthProvider() {
    _init();
  }

  Future<void> _init() async {
    try {
      final session = SupabaseService().client.auth.currentSession;
      if (session != null) {
        _user = await _fetchProfile(session.user.id);
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<AppUser> _fetchProfile(String userId) async {
    final response = await SupabaseService()
        .client
        .from('profiles')
        .select()
        .eq('id', userId)
        .single();
    return AppUser.fromMap(response);
  }

  Future<void> signIn(String email, String password) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      await SupabaseService().signIn(email, password);
      _user = await _fetchProfile(SupabaseService().currentUser!.id);
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> signUp(String email, String password) async {
    _loading = true;
    _error = null;
    notifyListeners();
    try {
      await SupabaseService().signUp(email, password);
    } catch (e) {
      _error = e.toString();
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    await SupabaseService().signOut();
    _user = null;
    notifyListeners();
  }
}
