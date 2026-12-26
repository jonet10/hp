import 'package:intl/intl.dart';

/// Modèle d'article éditorial (lié à la table articles de Supabase).
class Article {
  final String id;
  final String title;
  final String summary;
  final String content;
  final String category;
  final String authorName;
  final String? authorAvatar;
  final String imageUrl;
  final DateTime publishedAt;
  final int readingTime; // minutes
  final String slug;
  final bool allowComments;
  final String languageCode;

  Article({
    required this.id,
    required this.title,
    required this.summary,
    required this.content,
    required this.category,
    required this.authorName,
    this.authorAvatar,
    required this.imageUrl,
    required this.publishedAt,
    required this.readingTime,
    required this.slug,
    this.allowComments = true,
    this.languageCode = 'fr',
  });

  /// Formate la date de publication en français.
  String get formattedDate {
    return DateFormat('dd MMMM yyyy', 'fr_FR').format(publishedAt);
  }

  /// Formate la date de publication courte (relative).
  String get shortDate {
    final now = DateTime.now();
    final diff = now.difference(publishedAt);
    if (diff.inMinutes < 60) {
      return 'Il y a ${diff.inMinutes} min';
    }
    if (diff.inHours < 24) {
      return 'Il y a ${diff.inHours}h';
    }
    if (diff.inDays < 7) {
      return 'Il y a ${diff.inDays} j';
    }
    return formattedDate;
  }

  factory Article.fromMap(Map<String, dynamic> map) {
    return Article(
      id: map['id'] ?? '',
      title: map['title'] ?? '',
      summary: map['summary'] ?? '',
      content: map['content'] ?? '',
      category: map['category'] ?? '',
      authorName: map['author_name'] ?? 'Auteur',
      authorAvatar: map['author_avatar'],
      imageUrl: map['image_url'] ?? '',
      publishedAt: map['published_at'] != null
          ? DateTime.parse(map['published_at'])
          : DateTime.now(),
      readingTime: map['reading_time'] ?? 5,
      slug: map['slug'] ?? '',
      allowComments: map['allow_comments'] ?? true,
      languageCode: map['language_code'] ?? 'fr',
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'summary': summary,
      'content': content,
      'category': category,
      'author_name': authorName,
      'author_avatar': authorAvatar,
      'image_url': imageUrl,
      'published_at': publishedAt.toIso8601String(),
      'reading_time': readingTime,
      'slug': slug,
      'allow_comments': allowComments,
      'language_code': languageCode,
    };
  }
}
