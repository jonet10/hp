/// Modèle d'épisode de podcast.
class PodcastEpisode {
  final String id;
  final String title;
  final String? description;
  final String audioUrl;
  final int? duration; // secondes
  final bool isPublished;
  final DateTime? publishedAt;
  final String? podcastTitle;
  final String? coverImageUrl;

  PodcastEpisode({
    required this.id,
    required this.title,
    this.description,
    required this.audioUrl,
    this.duration,
    this.isPublished = true,
    this.publishedAt,
    this.podcastTitle,
    this.coverImageUrl,
  });

  String get formattedDuration {
    if (duration == null) return '';
    final minutes = duration! ~/ 60;
    final seconds = duration! % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  factory PodcastEpisode.fromMap(Map<String, dynamic> map) {
    return PodcastEpisode(
      id: map['id'] ?? '',
      title: map['title'] ?? '',
      description: map['description'],
      audioUrl: map['audio_url'] ?? '',
      duration: map['duration'],
      isPublished: map['is_published'] ?? true,
      publishedAt: map['published_at'] != null ? DateTime.parse(map['published_at']) : null,
      podcastTitle: map['podcast_title'],
      coverImageUrl: map['cover_image_url'],
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'audio_url': audioUrl,
      'duration': duration,
      'is_published': isPublished,
      'published_at': publishedAt?.toIso8601String(),
      'podcast_title': podcastTitle,
      'cover_image_url': coverImageUrl,
    };
  }
}
