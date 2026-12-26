/// Modèle utilisateur / profil.
class AppUser {
  final String id;
  final String? email;
  final String? fullName;
  final String? avatarUrl;
  final String language; // 'fr' ou 'ht'
  final bool isActive;
  final bool isVerified;

  AppUser({
    required this.id,
    this.email,
    this.fullName,
    this.avatarUrl,
    this.language = 'fr',
    this.isActive = true,
    this.isVerified = false,
  });

  factory AppUser.fromMap(Map<String, dynamic> map) {
    return AppUser(
      id: map['id'] ?? '',
      email: map['email'],
      fullName: map['full_name'],
      avatarUrl: map['avatar_url'],
      language: map['language'] ?? 'fr',
      isActive: map['is_active'] ?? true,
      isVerified: map['is_verified'] ?? false,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'email': email,
      'full_name': fullName,
      'avatar_url': avatarUrl,
      'language': language,
      'is_active': isActive,
      'is_verified': isVerified,
    };
  }
}
