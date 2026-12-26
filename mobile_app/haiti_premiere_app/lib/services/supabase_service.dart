import 'package:supabase_flutter/supabase_flutter.dart';
import '../models/article.dart';
import '../models/video.dart';
import '../models/podcast.dart';

class SupabaseService {
  static final SupabaseService _instance = SupabaseService._internal();
  factory SupabaseService() => _instance;
  SupabaseService._internal();

  SupabaseClient get client => Supabase.instance.client;

  Stream<bool> get authStateChanges => client.auth.onAuthStateChange.map(
        (event) => event.session != null,
      );

  Future<void> signIn(String email, String password) async {
    await client.auth.signInWithPassword(email: email, password: password);
  }

  Future<void> signUp(String email, String password) async {
    await client.auth.signUp(email: email, password: password);
  }

  Future<void> signOut() async {
    await client.auth.signOut();
  }

  User? get currentUser => client.auth.currentUser;

  // Articles
  Future<List<Article>> getPublishedArticles({int limit = 20, int offset = 0}) async {
    final response = await client
        .from('article_translations')
        .select('*, articles(*, authors(*))')
        .order('created_at', ascending: false)
        .range(offset, offset + limit - 1);
    return (response as List).map((e) => Article.fromMap(e)).toList();
  }

  Future<List<Video>> getPublishedVideos({int limit = 20, int offset = 0}) async {
    final response = await client
        .from('videos')
        .select('*')
        .eq('is_published', true)
        .order('created_at', ascending: false)
        .range(offset, offset + limit - 1);
    return (response as List).map((e) => Video.fromMap(e)).toList();
  }

  Future<List<PodcastEpisode>> getPublishedEpisodes({int limit = 20, int offset = 0}) async {
    final response = await client
        .from('podcast_episodes')
        .select('*')
        .eq('is_published', true)
        .order('published_at', ascending: false)
        .range(offset, offset + limit - 1);
    return (response as List).map((e) => PodcastEpisode.fromMap(e)).toList();
  }

  /// Récupère le flux TV actif (avec ses programmes).
  /// Retourne null si aucun flux n'est actif.
  Future<Map<String, dynamic>?> getActiveTvStream() async {
    final response = await client
        .from('tv_streams')
        .select('*, tv_programs(*)')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
    return response;
  }
}
