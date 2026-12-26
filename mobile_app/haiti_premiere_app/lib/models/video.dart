/// Modèle de vidéo (vidéothèque ou Web TV).
class Video {
  final String id;
  final String title;
  final String? description;
  final String videoUrl; // URL HLS ou stockage externe
  final String? thumbnailUrl;
  final int? duration; // secondes
  final bool isLive;
  final bool isPublished;
  final int viewsCount;
  final String? category;
  final DateTime? createdAt;

  Video({
    required this.id,
    required this.title,
    this.description,
    required this.videoUrl,
    this.thumbnailUrl,
    this.duration,
    this.isLive = false,
    this.isPublished = true,
    this.viewsCount = 0,
    this.category,
    this.createdAt,
  });

  /// Durée formatée (MM:SS).
  String get formattedDuration {
    if (duration == null) return '';
    final minutes = duration! ~/ 60;
    final seconds = duration! % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  factory Video.fromMap(Map<String, dynamic> map) {
    return Video(
      id: map['id'] ?? '',
      title: map['title'] ?? '',
      description: map['description'],
      videoUrl: map['video_url'] ?? '',
      thumbnailUrl: map['thumbnail_url'],
      duration: map['duration'],
      isLive: map['is_live'] ?? false,
      isPublished: map['is_published'] ?? true,
      viewsCount: map['views_count'] ?? 0,
      category: map['category'],
      createdAt: map['created_at'] != null ? DateTime.parse(map['created_at']) : null,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'video_url': videoUrl,
      'thumbnail_url': thumbnailUrl,
      'duration': duration,
      'is_live': isLive,
      'is_published': isPublished,
      'views_count': viewsCount,
      'category': category,
      'created_at': createdAt?.toIso8601String(),
    };
  }
}
