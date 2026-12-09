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

  Future<void> signOut() async {
    idToken = null;
    uid = null;
    email = null;
    for (final k in [_kToken, _kRefresh, _kUid, _kEmail]) {
      await prefs.remove(k);
    }
  }

  Future<Map<String, dynamic>> _postJson(Uri uri, Object body,
      {bool form = false}) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 15);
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

  Future<void> signIn(String mail, String password) async {
    final data = await _postJson(
      Uri.parse(
          'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FirebaseConfig.apiKey}'),
      {'email': mail.trim(), 'password': password, 'returnSecureToken': true},
    );
    await _saveSession(data['idToken'] as String, data['refreshToken'] as String,
        data['localId'] as String, data['email'] as String);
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
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 15);
    try {
      final req = await client.openUrl(method, uri);
      if (body != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close();
      final text = await res.transform(utf8.decoder).join();
      if (res.statusCode == 401 && await refreshSession()) {
        return await _request(method,
            uri.replace(queryParameters: {...uri.queryParameters, 'auth': idToken!}),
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

  static String chatIdFor(String a, String b) =>
      ([a, b]..sort()).join('_');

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
