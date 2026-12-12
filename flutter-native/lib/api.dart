import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:shared_preferences/shared_preferences.dart';

import 'firebase_config.dart';

/// Firebase Auth + Realtime Database over REST, same paths as the web app.
/// Every successful GET is cached in SharedPreferences so the app opens and
/// shows the last data with no connection.
class NxlApi {
  NxlApi(this.prefs);

  final SharedPreferences prefs;
  String? idToken;
  String? uid;
  String? email;
  bool lastFetchOk = false;

  static const _kToken = 'auth_id_token';
  static const _kRefresh = 'auth_refresh_token';
  static const _kUid = 'auth_uid';
  static const _kEmail = 'auth_email';

  bool get signedIn => uid != null;

  void restoreSession() {
    idToken = prefs.getString(_kToken);
    uid = prefs.getString(_kUid);
    email = prefs.getString(_kEmail);
  }

  Future<void> _saveSession(
      String token, String refresh, String userId, String mail) async {
    idToken = token;
    uid = userId;
    email = mail;
    await prefs.setString(_kToken, token);
    await prefs.setString(_kRefresh, refresh);
    await prefs.setString(_kUid, userId);
    await prefs.setString(_kEmail, mail);
  }

  Future<void> _clearSession() async {
    idToken = null;
    uid = null;
    email = null;
    for (final k in [_kToken, _kRefresh, _kUid, _kEmail]) {
      await prefs.remove(k);
    }
  }

  Future<void> signOut() async {
    await setPresence(false);
    await _clearSession();
  }

  /// Store UGC policy: report a user/post/reel -> reports/{pushId}.
  Future<void> report({
    required String targetUid,
    required String targetType,
    String targetId = '',
    required String reason,
  }) async {
    await push('reports', {
      'reporterUid': uid,
      'targetUid': targetUid,
      'targetType': targetType,
      'targetId': targetId,
      'reason': reason,
      'status': 'open',
      'timestamp': DateTime.now().millisecondsSinceEpoch,
    });
  }

  /// Delete account: re-auth with password, remove profile + username
  /// claim, then delete the Firebase Auth user (accounts:delete).
  Future<void> deleteAccount(String password) async {
    final mail = email;
    final myUid = uid;
    if (mail == null || myUid == null) throw NxlException('NOT_SIGNED_IN');
    await signIn(mail, password); // fresh token; throws if password wrong
    final profile = await myProfile().catchError((_) => null);
    final username = profile?['username'] as String?;
    await delete('users/$myUid');
    if (username != null && username.isNotEmpty) {
      await delete('usernames/$username').catchError((_) {});
      await delete('user_auth_lookup/$username').catchError((_) {});
    }
    await delete('profile_follows/$myUid').catchError((_) {});
    await _postJson(
      Uri.parse(
          'https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${FirebaseConfig.apiKey}'),
      {'idToken': idToken},
    );
    await _clearSession();
  }

  Future<Map<String, dynamic>> _postJson(Uri uri, Object body,
      {bool form = false}) async {
    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 15);
    try {
      final req = await client.postUrl(uri);
      if (form) {
        req.headers.contentType =
            ContentType('application', 'x-www-form-urlencoded');
        req.write((body as Map<String, String>)
            .entries
            .map((e) =>
                '${Uri.encodeQueryComponent(e.key)}=${Uri.encodeQueryComponent(e.value)}')
            .join('&'));
      } else {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close();
      final text = await res.transform(utf8.decoder).join();
      final decoded = text.isEmpty ? <String, dynamic>{} : jsonDecode(text);
      if (res.statusCode >= 400) {
        final msg = decoded is Map
            ? (decoded['error']?['message'] ?? decoded['error'] ?? text)
            : text;
        throw NxlException('$msg');
      }
      return (decoded as Map).cast<String, dynamic>();
    } finally {
      client.close(force: true);
    }
  }

  static String cleanUsername(String raw) =>
      raw.trim().toLowerCase().replaceFirst(RegExp(r'^@'), '');

  static String diceBearAvatar(String gender, String seed) {
    final female = gender == 'female';
    final clean = Uri.encodeComponent(
        (seed.trim().replaceFirst(RegExp(r'^@'), '').isEmpty
                ? 'NXL'
                : seed.trim().replaceFirst(RegExp(r'^@'), ''))
            .toLowerCase());
    final style = female ? 'adventurer' : 'avataaars';
    final bg = female ? 'fce7f3,fbcfe8' : 'dbeafe,e0e7ff';
    return 'https://api.dicebear.com/9.x/$style/svg?seed=$clean&backgroundColor=$bg';
  }

  /// Resolve a @username to its email exactly like the web login:
  /// user_auth_lookup/{username}, else usernames/{username} -> users/{uid}/email.
  Future<String?> emailForUsername(String username) async {
    final clean = cleanUsername(username);
    try {
      final lookup = await get('user_auth_lookup/$clean');
      if (lookup is String && lookup.contains('@')) return lookup;
    } catch (_) {}
    try {
      final owner = await get('usernames/$clean');
      if (owner is String && owner.isNotEmpty) {
        final mail = await get('users/$owner/email');
        if (mail is String && mail.contains('@')) return mail;
      }
    } catch (_) {}
    return null;
  }

  /// Sign in with email OR @username (web parity).
  Future<void> signIn(String identifier, String password) async {
    var mail = identifier.trim();
    if (!mail.contains('@')) {
      mail = await emailForUsername(mail) ?? mail;
    }
    final data = await _postJson(
      Uri.parse(
          'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FirebaseConfig.apiKey}'),
      {'email': mail, 'password': password, 'returnSecureToken': true},
    );
    await _saveSession(
        data['idToken'] as String,
        data['refreshToken'] as String,
        data['localId'] as String,
        data['email'] as String);
    unawaited(setPresence(true));
  }

  /// Create account + web-shaped profile (same fields as Nxl.html setup:
  /// users/{uid}, usernames/{username}, user_auth_lookup/{username},
  /// 10 welcome points + coin_ledger welcome_bonus).
  Future<void> signUp({
    required String email,
    required String password,
    required String nickname,
    required String username,
    required String gender,
    String bio = '',
  }) async {
    final mail = email.trim();
    final clean = cleanUsername(username);
    if (!RegExp(r'^[a-z0-9_]{3,20}$').hasMatch(clean)) {
      throw NxlException('INVALID_USERNAME');
    }
    // Best-effort pre-check (rules may block unauthenticated reads).
    try {
      final taken = await get('usernames/$clean');
      if (taken is String && taken.isNotEmpty) {
        throw NxlException('USERNAME_TAKEN');
      }
    } on NxlException {
      rethrow;
    } catch (_) {}
    final data = await _postJson(
      Uri.parse(
          'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FirebaseConfig.apiKey}'),
      {'email': mail, 'password': password, 'returnSecureToken': true},
    );
    await _saveSession(
        data['idToken'] as String,
        data['refreshToken'] as String,
        data['localId'] as String,
        data['email'] as String);
    final owner = await get('usernames/$clean').catchError((_) => null);
    if (owner is String && owner.isNotEmpty && owner != uid) {
      throw NxlException('USERNAME_TAKEN_CREATED');
    }
    await put('usernames/$clean', uid!);
    final now = DateTime.now();
    String two(int n) => n.toString().padLeft(2, '0');
    final today = '${now.year}-${two(now.month)}-${two(now.day)}';
    await put('users/$uid', {
      'uid': uid,
      'nickname': nickname.trim(),
      'username': clean,
      'privateGender': gender == 'female' ? 'female' : 'male',
      'bio': bio.trim().isEmpty ? 'عضو في مجتمع NXL' : bio.trim(),
      'avatarUrl': diceBearAvatar(gender, clean),
      'email': mail,
      'joinedAt': now.millisecondsSinceEpoch,
      'lastActiveDate': today,
      'streakCount': 1,
      'dailyQuests': {
        'date': today,
        'postDone': false,
        'engageCount': 0,
        'confessShared': false,
      },
      'points': 10,
      'isVerified': false,
      'verified': false,
      'isOnline': true,
      'showOnline': true,
      'soundFx': true,
      'allowConfessions': true,
      'heartsCoupleThemeEnabled': false,
      'statusMood': '🟢 متاح الآن',
      'themeAccent1': '#ff2a85',
      'themeAccent2': '#ff7300',
      'themeKey': 'neon',
    });
    await put('user_auth_lookup/$clean', mail).catchError((_) {});
    await push('coin_ledger/$uid', {
      'type': 'welcome_bonus',
      'deltaCoins': 10,
      'timestamp': now.millisecondsSinceEpoch,
      'note': 'رصيد ترحيبي',
    }).catchError((_) => null);
  }

  /// Password reset email (accepts email or @username).
  Future<void> sendPasswordReset(String identifier) async {
    var mail = identifier.trim();
    if (!mail.contains('@')) {
      mail = await emailForUsername(mail) ?? mail;
    }
    await _postJson(
      Uri.parse(
          'https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FirebaseConfig.apiKey}'),
      {'requestType': 'PASSWORD_RESET', 'email': mail},
    );
  }

  Future<void> setPresence(bool online) async {
    if (uid == null) return;
    try {
      await patch('users/$uid', {'isOnline': online});
    } catch (_) {}
  }

  /// Refresh the id token if possible; returns false when offline/expired.
  Future<bool> refreshSession() async {
    final refresh = prefs.getString(_kRefresh);
    if (refresh == null) return false;
    try {
      final data = await _postJson(
        Uri.parse(
            'https://securetoken.googleapis.com/v1/token?key=${FirebaseConfig.apiKey}'),
        {'grant_type': 'refresh_token', 'refresh_token': refresh},
        form: true,
      );
      idToken = data['id_token'] as String;
      uid = data['user_id'] as String;
      await prefs.setString(_kToken, idToken!);
      await prefs.setString(_kRefresh, data['refresh_token'] as String);
      await prefs.setString(_kUid, uid!);
      return true;
    } catch (_) {
      return false;
    }
  }

  Uri _dbUri(String path, {Map<String, String>? query}) {
    return Uri.parse('${FirebaseConfig.databaseUrl}/$path.json').replace(
      queryParameters: {
        if (idToken != null) 'auth': idToken!,
        ...?query,
      },
    );
  }

  Future<dynamic> _request(String method, Uri uri, [Object? body]) async {
    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 15);
    try {
      final req = await client.openUrl(method, uri);
      if (body != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close();
      final text = await res.transform(utf8.decoder).join();
      if (res.statusCode == 401 && await refreshSession()) {
        return await _request(
            method,
            uri.replace(
                queryParameters: {...uri.queryParameters, 'auth': idToken!}),
            body);
      }
      if (res.statusCode >= 400) throw NxlException('HTTP ${res.statusCode}');
      return text.isEmpty ? null : jsonDecode(text);
    } finally {
      client.close(force: true);
    }
  }

  /// GET with offline cache: returns fresh data and caches it, or the cached
  /// copy when the network fails. Sets [lastFetchOk].
  Future<dynamic> getCached(String path, {Map<String, String>? query}) async {
    final cacheKey = 'cache_$path';
    try {
      final data = await _request('GET', _dbUri(path, query: query));
      lastFetchOk = true;
      if (data != null) await prefs.setString(cacheKey, jsonEncode(data));
      return data;
    } catch (_) {
      lastFetchOk = false;
      final cached = prefs.getString(cacheKey);
      return cached == null ? null : jsonDecode(cached);
    }
  }

  Future<dynamic> get(String path, {Map<String, String>? query}) =>
      _request('GET', _dbUri(path, query: query));

  Future<dynamic> push(String path, Map<String, dynamic> value) =>
      _request('POST', _dbUri(path), value);

  Future<void> put(String path, Object value) async =>
      _request('PUT', _dbUri(path), value);

  Future<void> patch(String path, Map<String, dynamic> value) async =>
      _request('PATCH', _dbUri(path), value);

  Future<void> delete(String path) async => _request('DELETE', _dbUri(path));

  // ---- Domain helpers (same shapes as Nxl.html) ----

  Future<List<Map<String, dynamic>>> posts() async {
    final data = await getCached('posts',
        query: {'orderBy': r'"$key"', 'limitToLast': '50'});
    return _sortedList(data);
  }

  Future<List<Map<String, dynamic>>> reels() async {
    final data = await getCached('reels',
        query: {'orderBy': r'"$key"', 'limitToLast': '35'});
    return _sortedList(data);
  }

  Future<Map<String, dynamic>?> myProfile() async {
    if (uid == null) return null;
    final data = await getCached('users/$uid');
    return data is Map ? data.cast<String, dynamic>() : null;
  }

  Future<List<Map<String, dynamic>>> chatList() async {
    if (uid == null) return [];
    final data = await getCached('users/$uid/chats');
    final list = _sortedList(data, timeKey: 'lastMessageAt');
    return list;
  }

  static String chatIdFor(String a, String b) => ([a, b]..sort()).join('_');

  Future<List<Map<String, dynamic>>> messages(String chatId) async {
    final data = await getCached('private_chats/$chatId',
        query: {'orderBy': r'"$key"', 'limitToLast': '100'});
    final list = _sortedList(data);
    return list.reversed.toList();
  }

  Future<void> sendMessage(String targetUid, String targetName,
      Map<String, dynamic> myProfile, String text) async {
    final chatId = chatIdFor(uid!, targetUid);
    final now = DateTime.now().millisecondsSinceEpoch;
    await push('private_chats/$chatId', {
      'senderId': uid,
      'senderName': myProfile['nickname'] ?? 'مستخدم',
      'text': text,
      'delivered': false,
      'readBy': {uid!: true},
      'timestamp': now,
    });
    await patch('users/$uid/chats/$targetUid', {
      'targetUid': targetUid,
      'targetNickname': targetName,
      'lastMessage': text,
      'lastSenderUid': uid,
      'lastMessageAt': now,
      'lastMessageRead': true,
    });
    await patch('users/$targetUid/chats/$uid', {
      'targetUid': uid,
      'targetNickname': myProfile['nickname'] ?? 'مستخدم',
      'targetUsername': myProfile['username'] ?? '',
      'targetAvatarUrl': myProfile['avatarUrl'] ?? '',
      'lastMessage': text,
      'lastSenderUid': uid,
      'lastMessageAt': now,
      'lastMessageRead': false,
    });
  }

  Future<void> createPost(Map<String, dynamic> myProfile, String text) async {
    await push('posts', {
      'userId': uid,
      'nickname': myProfile['nickname'] ?? 'مستخدم',
      'username': myProfile['username'] ?? '',
      'isVerified': myProfile['isVerified'] ?? false,
      'avatarUrl': myProfile['avatarUrl'] ?? '',
      'text': text,
      'moodTag': '',
      'imageUrl': '',
      'timestamp': DateTime.now().millisecondsSinceEpoch,
      'likes': {},
      'reactions': {},
      'comments': {},
    });
  }

  Future<void> toggleLike(String collection, String id, bool liked) async {
    final path = '$collection/$id/likes/$uid';
    if (liked) {
      await delete(path);
    } else {
      await put(path, true);
    }
  }

  Future<void> deletePost(String id) => delete('posts/$id');
  Future<void> deleteReel(String id) => delete('reels/$id');

  /// Best-effort view increment (read-modify-write like the web counter;
  /// concurrent viewers may undercount slightly).
  Future<void> incrementReelViews(String id, int current) async {
    try {
      await put('reels/$id/views', current + 1);
    } catch (_) {}
  }

  /// Daily mystery box, same shape as web: users/{uid}.lastMysteryBoxDate,
  /// rewards [10,15,20,25,35,50], coin_ledger type mystery_box.
  /// Returns coins won, or null if already claimed today.
  Future<int?> claimDailyMysteryBox() async {
    if (uid == null) return null;
    final fresh = await get('users/$uid');
    final me =
        fresh is Map ? fresh.cast<String, dynamic>() : <String, dynamic>{};
    final now = DateTime.now();
    String two(int n) => n.toString().padLeft(2, '0');
    final today = '${now.year}-${two(now.month)}-${two(now.day)}';
    if (me['lastMysteryBoxDate'] == today) return null;
    const rewards = [10, 15, 20, 25, 35, 50];
    final won = rewards[now.microsecondsSinceEpoch % rewards.length];
    final points = (me['points'] as num?)?.toInt() ?? 0;
    await patch(
        'users/$uid', {'points': points + won, 'lastMysteryBoxDate': today});
    await push('coin_ledger/$uid', {
      'type': 'mystery_box',
      'deltaCoins': won,
      'timestamp': now.millisecondsSinceEpoch,
      'note': 'صندوق الحظ اليومي',
    }).catchError((_) => null);
    return won;
  }

  List<Map<String, dynamic>> _sortedList(dynamic data,
      {String timeKey = 'timestamp'}) {
    if (data is! Map) return [];
    final list = data.entries
        .where((e) => e.value is Map)
        .map((e) => {'id': e.key, ...(e.value as Map).cast<String, dynamic>()})
        .toList();
    list.sort((a, b) => ((b[timeKey] as num?) ?? (b['timestamp'] as num?) ?? 0)
        .compareTo((a[timeKey] as num?) ?? (a['timestamp'] as num?) ?? 0));
    return list;
  }
}

class NxlException implements Exception {
  NxlException(this.message);
  final String message;
  @override
  String toString() => message;
}

String timeAgo(dynamic ts) {
  final t = (ts as num?)?.toInt();
  if (t == null || t <= 0) return '';
  final diff = DateTime.now().millisecondsSinceEpoch - t;
  final mins = diff ~/ 60000;
  if (mins < 1) return 'الآن';
  if (mins < 60) return 'منذ $mins د';
  final hours = mins ~/ 60;
  if (hours < 24) return 'منذ $hours س';
  return 'منذ ${hours ~/ 24} يوم';
}

int mapCount(dynamic v) => v is Map ? v.length : 0;
