/// Mirrors `User` from api.secrets.
class User {
  const User({
    required this.id,
    required this.username,
    this.displayName,
    this.about,
    this.avatarUrl,
    this.accent,
    this.banner,
    this.status,
    this.email,
    this.emailVerified = false,
    this.official = false,
    this.createdAt,
  });

  factory User.fromJson(Map<String, dynamic> j) => User(
    id: j['id'] as String,
    username: (j['username'] as String?) ?? '',
    displayName: j['display_name'] as String?,
    about: j['about'] as String?,
    avatarUrl: j['avatar_url'] as String?,
    accent: j['accent'] as String?,
    banner: j['banner'] as String?,
    status: j['status'] is String ? j['status'] as String : null,
    email: j['email'] as String?,
    emailVerified: j['email_verified'] == true,
    official: j['official'] == true,
    createdAt: j['created_at'] as String?,
  );

  final String id;
  final String username;
  final String? displayName;
  final String? about;
  final String? avatarUrl;
  final String? accent;
  final String? banner;
  final String? status;
  final String? email;
  final bool emailVerified;
  final bool official;
  final String? createdAt;

  String get name => (displayName != null && displayName!.trim().isNotEmpty)
      ? displayName!
      : username;

  bool get needsVerification =>
      email != null && email!.isNotEmpty && !emailVerified;

  Map<String, dynamic> toJson() => {
    'id': id,
    'username': username,
    'display_name': displayName,
    'about': about,
    'avatar_url': avatarUrl,
    'accent': accent,
    'banner': banner,
    'status': status,
    'email': email,
    'email_verified': emailVerified,
    'official': official,
    'created_at': createdAt,
  };
}
