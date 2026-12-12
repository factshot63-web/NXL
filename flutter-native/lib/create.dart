// وحدة الإنشاء/التفاعل في NXL الأصلي — نفس مسارات وحقول الويب (Nxl.html).
//
// الاستثناءات الموثقة (بدون حزم جديدة، وبدون تعديل pubspec/main):
// 1) لا يوجد file_picker/image_picker في المشروع، فاختيار فيديو الريل من
//    الجهاز غير متاح حالياً. الحل المؤقت: ReelUploadSheet تقبل مسار ملف
//    محلي أو رابط فيديو مباشر، والرفع نفسه (ReelUploader.uploadFile) جاهز
//    بالكامل من مسار ملف — عند إضافة منتقي ملفات لاحقاً يُمرَّر المسار له فقط.
// 2) الويب يضغط الفيديو >3.5MB إلى 720p داخل المتصفح قبل الرفع؛ لا يوجد
//    محوّل فيديو في الحزم الحالية، فالرفع هنا للأصل كما هو مع نفس حد 40MB
//    ونفس رابط التشغيل المحسّن (f_auto,q_auto:eco,w_720) الذي يخزنه الويب.
// 3) الويب يمرّر avatarUrl على resolveSafeAvatar (بدائل حسب النوع/اليوزر)؛
//    هنا يُستخدم profile['avatarUrl'] كما هو، وAvatar يعرض الحرف الأول عند غيابه.
// 4) أنشطة/مهام الويب الجانبية (pushUserActivity / completeDailyQuest / EXP)
//    غير منفذة هنا؛ تُكتب البيانات الأساسية فقط بنفس الصيغة.
// 5) الصراحة المُرسلة لا تظهر للمرسِل بعد الإرسال (نفس سلوك الويب: لا فهرس
//    للمرسِل، الخيط يعيش تحت confessions/{ownerUid} فقط).

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';

import 'api.dart';
import 'glass.dart';

// ---------------------------------------------------------------- helpers

String _str(dynamic v) => v == null ? '' : '$v';
int _int(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;

List<Map<String, dynamic>> _listFromMap(dynamic data,
    {String timeKey = 'timestamp', bool ascending = false}) {
  if (data is! Map) return [];
  final list = data.entries
      .where((e) => e.value is Map)
      .map((e) => {'id': '${e.key}', ...(e.value as Map).cast<String, dynamic>()})
      .toList();
  list.sort((a, b) {
    final cmp = _int(a[timeKey]).compareTo(_int(b[timeKey]));
    return ascending ? cmp : -cmp;
  });
  return list;
}

/// Firebase قد يعيد المصفوفة كخريطة بمفاتيح رقمية.
List<String> _stringList(dynamic v) {
  if (v is List) return v.map(_str).toList();
  if (v is Map) {
    final keys = v.keys.map(_str).toList()
      ..sort((a, b) => _int(a).compareTo(_int(b)));
    return keys.map((k) => _str(v[k])).toList();
  }
  return [];
}

String _friendlyError(Object e) {
  final s = '$e';
  if (s.contains('SocketException') ||
      s.contains('Failed host') ||
      s.contains('Connection')) {
    return 'مفيش اتصال بالنت — حاول تاني لما النت يرجع';
  }
  if (s.contains('HTTP 401') || s.contains('HTTP 403')) {
    return 'الجلسة انتهت أو مفيش صلاحية — سجّل دخول تاني';
  }
  return 'حصلت مشكلة، حاول تاني';
}

void _snack(BuildContext context, String msg) {
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
      .showSnackBar(SnackBar(content: Text(msg)));
}

Widget _rtl(Widget child) =>
    Directionality(textDirection: TextDirection.rtl, child: child);

class _Empty extends StatelessWidget {
  const _Empty(this.text, {this.icon = Icons.inbox_outlined});
  final String text;
  final IconData icon;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 36),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, color: Colors.white38, size: 40),
          const SizedBox(height: 10),
          Text(text,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white60, height: 1.5)),
        ]),
      );
}

class _GradientButton extends StatelessWidget {
  const _GradientButton(
      {required this.label, required this.onTap, this.busy = false});
  final String label;
  final VoidCallback? onTap;
  final bool busy;
  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null && !busy;
    return SizedBox(
      height: 50,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          gradient: LinearGradient(
              colors: enabled
                  ? const [kPink, kOrange]
                  : const [Color(0xFF555566), Color(0xFF444455)]),
          boxShadow: enabled
              ? [
                  BoxShadow(
                      color: kPink.withValues(alpha: 0.4),
                      blurRadius: 18,
                      offset: const Offset(0, 6))
                ]
              : null,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(18),
            onTap: enabled ? onTap : null,
            child: Center(
              child: busy
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                          color: Colors.white, strokeWidth: 3))
                  : Text(label,
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.bold)),
            ),
          ),
        ),
      ),
    );
  }
}

InputDecoration _fieldDecoration(String hint, {IconData? icon}) {
  OutlineInputBorder border(Color c) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: BorderSide(color: c),
      );
  return InputDecoration(
    hintText: hint,
    hintStyle: const TextStyle(color: Colors.white54),
    prefixIcon: icon == null ? null : Icon(icon, color: Colors.white70),
    filled: true,
    fillColor: Colors.white.withValues(alpha: 0.08),
    border: border(Colors.white.withValues(alpha: 0.2)),
    enabledBorder: border(Colors.white.withValues(alpha: 0.2)),
    focusedBorder: border(kPink),
  );
}

const _white = TextStyle(color: Colors.white);
const _white70 = TextStyle(color: Colors.white70);
const _white54 = TextStyle(color: Colors.white54, fontSize: 12);

/// هيكل موحّد للشيتات: زجاج + عنوان + محتوى + صف إدخال اختياري بالأسفل.
class _SheetShell extends StatelessWidget {
  const _SheetShell(
      {required this.title, required this.child, this.bottom});
  final String title;
  final Widget child;
  final Widget? bottom;

  @override
  Widget build(BuildContext context) {
    return _rtl(Padding(
      padding: EdgeInsets.only(
          bottom: MediaQuery.of(context).viewInsets.bottom + 12,
          left: 12,
          right: 12,
          top: 12),
      child: ConstrainedBox(
        constraints:
            BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.86),
        child: Glass(
          radius: 28,
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Row(children: [
              Expanded(
                child: Text(title,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w900)),
              ),
              IconButton(
                icon: const Icon(Icons.close, color: Colors.white70),
                onPressed: () => Navigator.pop(context),
              ),
            ]),
            Flexible(child: child),
            if (bottom != null) ...[const SizedBox(height: 10), bottom!],
          ]),
        ),
      ),
    ));
  }
}

Future<void> _showSheet(BuildContext context, Widget sheet) =>
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (_) => sheet,
    );

class _CommentTile extends StatelessWidget {
  const _CommentTile({required this.comment, this.handle});
  final Map<String, dynamic> comment;
  final String? handle;
  @override
  Widget build(BuildContext context) {
    final name = handle ?? _str(comment['nickname']);
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Glass(
        radius: 18,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text(name.isEmpty ? 'مستخدم' : name,
                  style: const TextStyle(
                      color: kOrange, fontWeight: FontWeight.bold)),
            ),
            Text(timeAgo(comment['timestamp']), style: _white54),
          ]),
          const SizedBox(height: 3),
          Text(_str(comment['text']),
              style: const TextStyle(color: Colors.white, height: 1.45)),
        ]),
      ),
    );
  }
}

class _InputRow extends StatelessWidget {
  const _InputRow(
      {required this.controller,
      required this.hint,
      required this.onSend,
      this.busy = false});
  final TextEditingController controller;
  final String hint;
  final VoidCallback onSend;
  final bool busy;
  @override
  Widget build(BuildContext context) {
    return Glass(
      radius: 999,
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      child: Row(children: [
        Expanded(
          child: TextField(
            controller: controller,
            style: _white,
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: const TextStyle(color: Colors.white54),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(horizontal: 14),
            ),
            onSubmitted: (_) => onSend(),
          ),
        ),
        IconButton(
          onPressed: busy ? null : onSend,
          icon: busy
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                      color: kPink, strokeWidth: 2.5))
              : const Icon(Icons.send, color: kPink),
        ),
      ]),
    );
  }
}

// ------------------------------------------------- 1) تعليقات منشور + استطلاع

/// تعليقات `posts/{postId}/comments` بنفس حقول الويب
/// `{userId, nickname, text, timestamp}`، وتصويت الاستطلاع إن وجد
/// `posts/{postId}/poll` (`{question, options[], votes{uid: idx}}`)
/// بكتابة `posts/{postId}/poll/votes/{uid} = idx` (نفس نتيجة transaction الويب).
/// مرّر [post] إن كانت بيانات المنشور عندك أصلاً لتوفير قراءة؛ وإلا تُقرأ.
class PostCommentsSheet extends StatefulWidget {
  const PostCommentsSheet({
    super.key,
    required this.api,
    required this.profile,
    required this.postId,
    this.post,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final String postId;
  final Map<String, dynamic>? post;

  static Future<void> show(BuildContext context,
          {required NxlApi api,
          required Map<String, dynamic> profile,
          required String postId,
          Map<String, dynamic>? post}) =>
      _showSheet(
          context,
          PostCommentsSheet(
              api: api, profile: profile, postId: postId, post: post));

  @override
  State<PostCommentsSheet> createState() => _PostCommentsSheetState();
}

class _PostCommentsSheetState extends State<PostCommentsSheet> {
  final _input = TextEditingController();
  List<Map<String, dynamic>> _comments = [];
  Map<String, dynamic>? _poll;
  bool _loading = true;
  bool _sending = false;
  bool _online = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _applyPost(widget.post);
    _load();
    _timer = Timer.periodic(const Duration(seconds: 10), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _input.dispose();
    super.dispose();
  }

  void _applyPost(Map<String, dynamic>? post) {
    final poll = post?['poll'];
    _poll = poll is Map ? poll.cast<String, dynamic>() : null;
    if (post != null) {
      _comments =
          _listFromMap(post['comments'], ascending: true);
    }
  }

  Future<void> _load() async {
    final data = await widget.api.getCached('posts/${widget.postId}');
    if (!mounted) return;
    setState(() {
      _online = widget.api.lastFetchOk;
      _loading = false;
      if (data is Map) _applyPost(data.cast<String, dynamic>());
    });
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending || widget.api.uid == null) return;
    setState(() => _sending = true);
    try {
      await widget.api.push('posts/${widget.postId}/comments', {
        'userId': widget.api.uid,
        'nickname': widget.profile['nickname'] ?? 'مستخدم',
        'text': text,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      });
      _input.clear();
      await _load();
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _vote(int idx) async {
    final uid = widget.api.uid;
    if (uid == null) return;
    // تحديث متفائل محلي ثم كتابة؛ عند الفشل نعيد القراءة.
    setState(() {
      final votes = Map<String, dynamic>.from(
          (_poll?['votes'] as Map?)?.cast<String, dynamic>() ?? {});
      votes[uid] = idx;
      _poll = {...?_poll, 'votes': votes};
    });
    try {
      await widget.api.put('posts/${widget.postId}/poll/votes/$uid', idx);
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
      await _load();
    }
  }

  Widget _pollCard() {
    final poll = _poll!;
    final options = _stringList(poll['options']);
    final votes = (poll['votes'] as Map?) ?? {};
    final total = votes.length;
    final myVote = votes[widget.api.uid];
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Glass(
        radius: 20,
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text('📊 ${_str(poll['question']).isEmpty ? 'استفتاء' : poll['question']}',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.bold)),
            ),
            Text('$total صوت', style: _white54),
          ]),
          const SizedBox(height: 10),
          for (var i = 0; i < options.length; i++) ...[
            Builder(builder: (_) {
              final cnt = votes.values.where((v) => _int(v) == i).length;
              final pct = total == 0 ? 0 : (cnt * 100 / total).round();
              final picked = myVote != null && _int(myVote) == i;
              return InkWell(
                onTap: () => _vote(i),
                borderRadius: BorderRadius.circular(999),
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(999),
                    color: picked
                        ? kPink.withValues(alpha: 0.22)
                        : Colors.black.withValues(alpha: 0.3),
                    border: Border.all(
                        color: picked
                            ? kPink
                            : Colors.white.withValues(alpha: 0.15)),
                  ),
                  child: Row(children: [
                    Expanded(
                        child: Text(
                            '${options[i]}${picked ? ' ✓' : ''}',
                            style: _white)),
                    Text('$pct% ($cnt)',
                        style: const TextStyle(color: kPink, fontSize: 12)),
                  ]),
                ),
              );
            }),
            if (i < options.length - 1) const SizedBox(height: 8),
          ],
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final hasPoll = _poll != null && _stringList(_poll!['options']).length >= 2;
    return _SheetShell(
      title: '💬 التعليقات',
      bottom: _InputRow(
          controller: _input,
          hint: 'اكتب تعليقاً...',
          onSend: _send,
          busy: _sending),
      child: _loading && _comments.isEmpty && !hasPoll
          ? const Padding(
              padding: EdgeInsets.symmetric(vertical: 40),
              child: Center(child: CircularProgressIndicator(color: kPink)))
          : ListView(
              shrinkWrap: true,
              children: [
                OfflineBanner(online: _online),
                if (hasPoll) _pollCard(),
                if (_comments.isEmpty)
                  const _Empty('لا توجد تعليقات بعد — كن أول من يعلّق',
                      icon: Icons.chat_bubble_outline)
                else
                  for (final c in _comments) _CommentTile(comment: c),
              ],
            ),
    );
  }
}

// ------------------------------------------------- 2) تعليقات ريل + رفع ريلز

/// تعليقات `reels/{reelId}/comments` بنفس حقول الويب
/// `{userId, nickname, username, text, timestamp}`.
class ReelCommentsSheet extends StatefulWidget {
  const ReelCommentsSheet({
    super.key,
    required this.api,
    required this.profile,
    required this.reelId,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final String reelId;

  static Future<void> show(BuildContext context,
          {required NxlApi api,
          required Map<String, dynamic> profile,
          required String reelId}) =>
      _showSheet(context,
          ReelCommentsSheet(api: api, profile: profile, reelId: reelId));

  @override
  State<ReelCommentsSheet> createState() => _ReelCommentsSheetState();
}

class _ReelCommentsSheetState extends State<ReelCommentsSheet> {
  final _input = TextEditingController();
  List<Map<String, dynamic>> _comments = [];
  bool _loading = true;
  bool _sending = false;
  bool _online = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 10), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _input.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final data =
        await widget.api.getCached('reels/${widget.reelId}/comments');
    if (!mounted) return;
    setState(() {
      _online = widget.api.lastFetchOk;
      _loading = false;
      _comments = _listFromMap(data, ascending: true);
    });
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending || widget.api.uid == null) return;
    setState(() => _sending = true);
    try {
      await widget.api.push('reels/${widget.reelId}/comments', {
        'userId': widget.api.uid,
        'nickname': widget.profile['nickname'] ?? 'مستخدم',
        'username': widget.profile['username'] ?? '',
        'text': text,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      });
      _input.clear();
      await _load();
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SheetShell(
      title: '💬 تعليقات الريل',
      bottom: _InputRow(
          controller: _input,
          hint: 'اكتب تعليقاً...',
          onSend: _send,
          busy: _sending),
      child: _loading && _comments.isEmpty
          ? const Padding(
              padding: EdgeInsets.symmetric(vertical: 40),
              child: Center(child: CircularProgressIndicator(color: kPink)))
          : ListView(shrinkWrap: true, children: [
              OfflineBanner(online: _online),
              if (_comments.isEmpty)
                const _Empty('كن أول من يعلق على هذا الريل 🎬',
                    icon: Icons.movie_outlined)
              else
                for (final c in _comments)
                  _CommentTile(
                    comment: c,
                    handle:
                        '@${_str(c['username']).isNotEmpty ? c['username'] : (c['nickname'] ?? 'عضو')}',
                  ),
            ]),
    );
  }
}

/// رفع ريلز إلى Cloudinary ثم حفظه في `reels` بنفس حقول الويب
/// (publishNxlReel / uploadReel في Nxl.html).
class ReelUploader {
  static const cloudName = 'mmwnaryk';
  static const uploadPreset = 'nxl_reels';
  static const folder = 'nxl-reels';
  static const maxSizeMb = 40;
  static const categories = ['ترفيه', 'موسيقى', 'يوميات', 'ألعاب', 'إبداع'];

  /// نفس optimizeCloudinaryReelUrl في الويب.
  static String optimizeUrl(String url) {
    if (!url.contains('res.cloudinary.com/') ||
        !url.contains('/video/upload/')) {
      return url;
    }
    if (url.contains('/video/upload/f_auto') ||
        url.contains('/video/upload/q_auto')) {
      return url;
    }
    return url.replaceFirst(
        '/video/upload/', '/video/upload/f_auto,q_auto:eco,w_720/');
  }

  static String _mimeFor(String path) {
    final p = path.toLowerCase();
    if (p.endsWith('.mov')) return 'video/quicktime';
    if (p.endsWith('.webm')) return 'video/webm';
    if (p.endsWith('.mkv')) return 'video/x-matroska';
    if (p.endsWith('.avi')) return 'video/x-msvideo';
    return 'video/mp4';
  }

  /// يرفع ملفاً محلياً (unsigned preset) ويعيد رابط التشغيل المحسّن.
  /// [onProgress] نسبة 0..1 من بايتات الملف المُرسلة.
  /// يرمي [NxlException] برسالة عربية عند تجاوز 40MB أو فشل الرفع.
  static Future<String> uploadFileToCloudinary(String path,
      {void Function(double progress)? onProgress}) async {
    final file = File(path.trim());
    if (!await file.exists()) {
      throw NxlException('الملف مش موجود في المسار ده');
    }
    final size = await file.length();
    if (size > maxSizeMb * 1024 * 1024) {
      throw NxlException(
          'حجم الفيديو كبير جداً (الحد الأقصى $maxSizeMb ميجا للحفاظ على الباقة)');
    }
    if (size == 0) throw NxlException('الملف فاضي');

    final boundary =
        'nxl-${DateTime.now().microsecondsSinceEpoch.toRadixString(16)}';
    final filename = file.uri.pathSegments.isNotEmpty
        ? file.uri.pathSegments.last
        : 'reel.mp4';
    String field(String name, String value) =>
        '--$boundary\r\nContent-Disposition: form-data; name="$name"\r\n\r\n$value\r\n';
    final head = utf8.encode(
        '${field('upload_preset', uploadPreset)}${field('folder', folder)}'
        '--$boundary\r\nContent-Disposition: form-data; name="file"; '
        'filename="$filename"\r\nContent-Type: ${_mimeFor(path)}\r\n\r\n');
    final tail = utf8.encode('\r\n--$boundary--\r\n');

    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 20);
    try {
      final req = await client.postUrl(Uri.parse(
          'https://api.cloudinary.com/v1_1/$cloudName/video/upload'));
      req.headers.contentType =
          ContentType('multipart', 'form-data', parameters: {
        'boundary': boundary,
      });
      req.contentLength = head.length + size + tail.length;
      req.add(head);
      var sent = 0;
      await req.addStream(file.openRead().map((chunk) {
        sent += chunk.length;
        onProgress?.call(size == 0 ? 1 : sent / size);
        return chunk;
      }));
      req.add(tail);
      final res = await req.close();
      final text = await res.transform(utf8.decoder).join();
      dynamic decoded;
      try {
        decoded = text.isEmpty ? null : jsonDecode(text);
      } catch (_) {
        decoded = null;
      }
      final secureUrl =
          decoded is Map ? decoded['secure_url'] as String? : null;
      if (secureUrl == null || secureUrl.isEmpty) {
        final msg = decoded is Map
            ? _str((decoded['error'] as Map?)?['message'])
            : '';
        throw NxlException(
            msg.isNotEmpty ? msg : 'فشل رفع الفيديو إلى Cloudinary');
      }
      return optimizeUrl(secureUrl);
    } on NxlException {
      rethrow;
    } catch (e) {
      throw NxlException(_friendlyError(e));
    } finally {
      client.close(force: true);
    }
  }

  /// حفظ سجل الريل في Firebase بنفس حقول publishNxlReel. يعيد pushId إن توفر.
  static Future<String?> saveReel(
    NxlApi api,
    Map<String, dynamic> profile, {
    required String videoUrl,
    required String caption,
    required String category,
  }) async {
    final res = await api.push('reels', {
      'userId': api.uid,
      'nickname': profile['nickname'] ?? 'مستخدم',
      'username': profile['username'] ?? '',
      'avatarUrl': profile['avatarUrl'] ?? '',
      'isVerified': profile['isVerified'] == true,
      'videoUrl': videoUrl,
      'caption': caption.trim(),
      'category': categories.contains(category) ? category : 'ترفيه',
      'views': 0,
      'likes': <String, dynamic>{},
      'comments': <String, dynamic>{},
      'timestamp': DateTime.now().millisecondsSinceEpoch,
    });
    return res is Map ? res['name'] as String? : null;
  }

  /// رفع من مسار ملف ثم نشر. يعيد pushId الريل إن توفر.
  static Future<String?> uploadAndPublish(
    NxlApi api,
    Map<String, dynamic> profile, {
    required String path,
    required String caption,
    required String category,
    void Function(double progress)? onProgress,
  }) async {
    final url = await uploadFileToCloudinary(path, onProgress: onProgress);
    return saveReel(api, profile,
        videoUrl: url, caption: caption, category: category);
  }

  /// نشر من رابط فيديو مباشر جاهز (بدون رفع) — نفس سجل الويب.
  static Future<String?> publishFromUrl(
    NxlApi api,
    Map<String, dynamic> profile, {
    required String videoUrl,
    required String caption,
    required String category,
  }) {
    final url = videoUrl.trim();
    if (!url.startsWith('http')) {
      throw NxlException('الرابط لازم يبدأ بـ http');
    }
    return saveReel(api, profile,
        videoUrl: optimizeUrl(url), caption: caption, category: category);
  }
}

/// واجهة نشر ريل. مؤقتاً (لا منتقي ملفات في الحزم): مسار ملف محلي أو رابط
/// مباشر + وصف (حتى 220 حرفاً كالويب) + تصنيف من تصنيفات الويب الخمسة.
class ReelUploadSheet extends StatefulWidget {
  const ReelUploadSheet({
    super.key,
    required this.api,
    required this.profile,
    this.onPublished,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final VoidCallback? onPublished;

  static Future<void> show(BuildContext context,
          {required NxlApi api,
          required Map<String, dynamic> profile,
          VoidCallback? onPublished}) =>
      _showSheet(
          context,
          ReelUploadSheet(
              api: api, profile: profile, onPublished: onPublished));

  @override
  State<ReelUploadSheet> createState() => _ReelUploadSheetState();
}

class _ReelUploadSheetState extends State<ReelUploadSheet> {
  final _pathOrUrl = TextEditingController();
  final _caption = TextEditingController();
  String _category = 'ترفيه';
  bool _busy = false;
  double? _progress;
  String? _error;

  @override
  void dispose() {
    _pathOrUrl.dispose();
    _caption.dispose();
    super.dispose();
  }

  Future<void> _publish() async {
    final src = _pathOrUrl.text.trim();
    if (src.isEmpty || _busy) {
      setState(() => _error = 'حط مسار الفيديو أو رابطه الأول');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _progress = src.startsWith('http') ? null : 0;
    });
    try {
      if (src.startsWith('http')) {
        await ReelUploader.publishFromUrl(widget.api, widget.profile,
            videoUrl: src, caption: _caption.text, category: _category);
      } else {
        await ReelUploader.uploadAndPublish(widget.api, widget.profile,
            path: src,
            caption: _caption.text,
            category: _category,
            onProgress: (p) {
              if (mounted) setState(() => _progress = p);
            });
      }
      if (!mounted) return;
      widget.onPublished?.call();
      Navigator.pop(context);
      _snack(context, '🎬 تم نشر الريل بنجاح!');
    } catch (e) {
      if (mounted) {
        setState(() => _error = e is NxlException ? e.message : _friendlyError(e));
      }
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
          _progress = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return _SheetShell(
      title: '🎬 نشر ريل جديد',
      child: SingleChildScrollView(
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'اختيار الفيديو من الجهاز لسه مش متاح في النسخة دي — '
                'الصق مسار ملف الفيديو على الجهاز أو رابط فيديو مباشر. '
                'الحد الأقصى ${ReelUploader.maxSizeMb} ميجا.',
                style: TextStyle(color: Colors.white60, height: 1.5),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _pathOrUrl,
                style: _white,
                textDirection: TextDirection.ltr,
                decoration: _fieldDecoration(
                    '/storage/emulated/0/DCIM/video.mp4  أو  https://…',
                    icon: Icons.movie_outlined),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _caption,
                style: _white,
                maxLines: 2,
                maxLength: 220,
                decoration: _fieldDecoration('اكتب وصفاً جذاباً للريل...',
                    icon: Icons.edit_outlined),
              ),
              const SizedBox(height: 4),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final c in ReelUploader.categories)
                    ChoiceChip(
                      label: Text(c),
                      selected: _category == c,
                      onSelected: (_) => setState(() => _category = c),
                      selectedColor: kPink.withValues(alpha: 0.35),
                      backgroundColor: Colors.white.withValues(alpha: 0.08),
                      labelStyle: _white,
                      side: BorderSide(
                          color: _category == c
                              ? kPink
                              : Colors.white.withValues(alpha: 0.2)),
                    ),
                ],
              ),
              if (_progress != null) ...[
                const SizedBox(height: 14),
                LinearProgressIndicator(
                    value: _progress,
                    color: kPink,
                    backgroundColor: Colors.white.withValues(alpha: 0.12)),
                const SizedBox(height: 6),
                Text('جاري الرفع… ${((_progress ?? 0) * 100).round()}%',
                    style: _white70),
              ],
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(_error!,
                    style: const TextStyle(color: Colors.redAccent)),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: _GradientButton(
                    label: '🚀 رفع ونشر الريل',
                    onTap: _publish,
                    busy: _busy),
              ),
            ]),
      ),
    );
  }
}

// ------------------------------------------------- 3) الصراحة (Confessions)

/// صندوق الصراحة: قراءة `confessions/{uid}` (خيوط واردة)، إرسال اعتراف
/// لصاحب يوزر، والرد/كشف الهوية على خيط وارد — بنفس بنية الويب:
/// `confessions/{ownerUid}/{threadId}` =
/// `{ownerUid, text, senderUid, senderNickname, senderUsername, senderAvatar,
///   revealStatus: 'hidden'|'revealed', ownerReply, timestamp, lastActivity}`
/// (+ `revealedAt` عند الكشف). هوية المرسِل مخفية في الواجهة حتى الكشف،
/// رغم تخزينها في السجل كما يفعل الويب.
class ConfessionsScreen extends StatefulWidget {
  const ConfessionsScreen({
    super.key,
    required this.api,
    required this.profile,
    this.online = true,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  @override
  State<ConfessionsScreen> createState() => _ConfessionsScreenState();
}

class _ConfessionsScreenState extends State<ConfessionsScreen> {
  List<Map<String, dynamic>> _threads = [];
  bool _loading = true;
  bool _online = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _online = widget.online;
    _load();
    _timer = Timer.periodic(const Duration(seconds: 10), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final uid = widget.api.uid;
    if (uid == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    final data = await widget.api.getCached('confessions/$uid');
    if (!mounted) return;
    setState(() {
      _online = widget.api.lastFetchOk;
      _loading = false;
      _threads = _listFromMap(data, timeKey: 'lastActivity');
    });
  }

  Future<void> _sendConfession() async {
    final username = TextEditingController();
    final text = TextEditingController();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => _SheetShell(
        title: '🎭 ابعت صراحة مجهولة',
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(
            controller: username,
            style: _white,
            textDirection: TextDirection.ltr,
            decoration:
                _fieldDecoration('@username صاحب الصندوق', icon: Icons.person_outline),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: text,
            style: _white,
            maxLines: 4,
            decoration: _fieldDecoration('اكتب رسالتك المجهولة...'),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: _GradientButton(
                label: 'إرسال الصراحة',
                onTap: () => Navigator.pop(ctx, true)),
          ),
        ]),
      ),
    );
    final targetName =
        username.text.trim().toLowerCase().replaceFirst(RegExp(r'^@'), '');
    final body = text.text.trim();
    username.dispose();
    text.dispose();
    if (ok != true || !mounted) return;
    if (targetName.isEmpty || body.isEmpty) {
      _snack(context, '⚠️ اكتب اليوزر ورسالتك المجهولة أولاً');
      return;
    }
    try {
      final targetUid = await widget.api.get('usernames/$targetName');
      if (targetUid is! String || targetUid.isEmpty) {
        if (mounted) _snack(context, '⚠️ مفيش مستخدم باليوزر ده');
        return;
      }
      final target = await widget.api.get('users/$targetUid');
      if (target is Map && target['allowConfessions'] == false) {
        if (mounted) _snack(context, '🔒 هذا المستخدم قفل رسائل الصراحة');
        return;
      }
      final now = DateTime.now().millisecondsSinceEpoch;
      await widget.api.push('confessions/$targetUid', {
        'ownerUid': targetUid,
        'text': body,
        'senderUid': widget.api.uid,
        'senderNickname': widget.profile['nickname'],
        'senderUsername': widget.profile['username'],
        'senderAvatar': widget.profile['avatarUrl'],
        'revealStatus': 'hidden',
        'ownerReply': '',
        'timestamp': now,
        'lastActivity': now,
      });
      if (mounted) _snack(context, '🎭 تم إرسال صراحتك المجهولة بنجاح!');
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    }
  }

  void _openThread(Map<String, dynamic> thread) {
    _showSheet(
        context,
        _ConfessionThreadSheet(
            api: widget.api, thread: thread, onChanged: _load));
  }

  @override
  Widget build(BuildContext context) {
    return _rtl(Stack(children: [
      RefreshIndicator(
        onRefresh: _load,
        color: kPink,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
          children: [
            OfflineBanner(online: _online),
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('🎭 صندوق الصراحة',
                  style: TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.w900)),
            ),
            if (_loading && _threads.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 60),
                child:
                    Center(child: CircularProgressIndicator(color: kPink)),
              )
            else if (_threads.isEmpty)
              const _Empty('لا توجد رسائل صراحة بعد.',
                  icon: Icons.mark_email_unread_outlined)
            else
              for (final t in _threads) ...[
                Glass(
                  radius: 22,
                  padding: const EdgeInsets.all(14),
                  child: InkWell(
                    onTap: () => _openThread(t),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(children: [
                            Expanded(
                              child: Text(
                                t['revealStatus'] == 'revealed'
                                    ? '${_str(t['senderNickname']).isEmpty ? 'مستخدم' : t['senderNickname']} (@${_str(t['senderUsername'])})'
                                    : '🎭 مجهول الهوية',
                                style: TextStyle(
                                    color: t['revealStatus'] == 'revealed'
                                        ? Colors.greenAccent
                                        : const Color(0xFFC084FC),
                                    fontWeight: FontWeight.bold),
                              ),
                            ),
                            Text(
                                timeAgo(t['lastActivity'] ?? t['timestamp']),
                                style: _white54),
                          ]),
                          const SizedBox(height: 6),
                          Text(_str(t['text']),
                              style: const TextStyle(
                                  color: Colors.white, height: 1.5)),
                          const SizedBox(height: 8),
                          Text(
                              _str(t['ownerReply']).isNotEmpty
                                  ? '✅ تم الرد'
                                  : '⏳ بانتظار ردك',
                              style: _white54),
                        ]),
                  ),
                ),
                const SizedBox(height: 12),
              ],
          ],
        ),
      ),
      PositionedDirectional(
        bottom: 104,
        end: 18,
        child: FloatingActionButton.extended(
          backgroundColor: kPink,
          onPressed: _sendConfession,
          icon: const Icon(Icons.send, color: Colors.white),
          label: const Text('ابعت صراحة',
              style: TextStyle(color: Colors.white)),
        ),
      ),
    ]));
  }
}

class _ConfessionThreadSheet extends StatefulWidget {
  const _ConfessionThreadSheet(
      {required this.api, required this.thread, required this.onChanged});
  final NxlApi api;
  final Map<String, dynamic> thread;
  final VoidCallback onChanged;
  @override
  State<_ConfessionThreadSheet> createState() =>
      _ConfessionThreadSheetState();
}

class _ConfessionThreadSheetState extends State<_ConfessionThreadSheet> {
  final _reply = TextEditingController();
  late Map<String, dynamic> _t;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _t = Map.of(widget.thread);
  }

  @override
  void dispose() {
    _reply.dispose();
    super.dispose();
  }

  String get _path => 'confessions/${widget.api.uid}/${_t['id']}';

  Future<void> _patch(Map<String, dynamic> values, String doneMsg) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await widget.api.patch(_path, values);
      if (!mounted) return;
      setState(() => _t = {..._t, ...values});
      widget.onChanged();
      _snack(context, doneMsg);
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final revealed = _t['revealStatus'] == 'revealed';
    return _SheetShell(
      title: '🎭 رسالة صراحة',
      bottom: _InputRow(
        controller: _reply,
        hint: 'اكتب ردك...',
        busy: _busy,
        onSend: () {
          final text = _reply.text.trim();
          if (text.isEmpty) return;
          _reply.clear();
          _patch({
            'ownerReply': text,
            'lastActivity': DateTime.now().millisecondsSinceEpoch,
          }, '💬 تم إرسال ردك على الصراحة');
        },
      ),
      child: SingleChildScrollView(
        child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                revealed
                    ? '✅ الهوية مكشوفة: ${_str(_t['senderNickname']).isEmpty ? 'مستخدم' : _t['senderNickname']} (@${_str(_t['senderUsername'])})'
                    : 'الهوية مخفية حالياً',
                style: TextStyle(
                    color: revealed
                        ? Colors.greenAccent
                        : const Color(0xFFC084FC),
                    fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              Glass(
                radius: 18,
                padding: const EdgeInsets.all(12),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(revealed ? _str(_t['senderNickname']) : '🎭 مجهول',
                          style: const TextStyle(
                              color: Color(0xFFC084FC),
                              fontSize: 12,
                              fontWeight: FontWeight.bold)),
                      const SizedBox(height: 4),
                      Text(_str(_t['text']),
                          style: const TextStyle(
                              color: Colors.white, height: 1.5)),
                    ]),
              ),
              if (_str(_t['ownerReply']).isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(18),
                    gradient:
                        const LinearGradient(colors: [kPink, kOrange]),
                  ),
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('رد صاحب الصندوق',
                            style: TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                                fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Text(_str(_t['ownerReply']),
                            style: const TextStyle(
                                color: Colors.white, height: 1.5)),
                      ]),
                ),
              ],
              if (!revealed && _t['senderUid'] != null) ...[
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: _busy
                        ? null
                        : () => _patch({
                              'revealStatus': 'revealed',
                              'revealedAt':
                                  DateTime.now().millisecondsSinceEpoch,
                            }, '🕵️ تم كشف هوية المرسل'),
                    icon: const Icon(Icons.visibility_outlined,
                        color: Colors.amber),
                    label: const Text('🕵️ كشف هوية المرسل',
                        style: TextStyle(color: Colors.amber)),
                    style: OutlinedButton.styleFrom(
                        side: BorderSide(
                            color: Colors.amber.withValues(alpha: 0.5)),
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18)),
                        padding: const EdgeInsets.symmetric(vertical: 12)),
                  ),
                ),
              ],
            ]),
      ),
    );
  }
}

// ------------------------------------------------- 4) المواجهات (Battles)

/// مواجهات `poll_battles` بنفس صيغة الويب:
/// `{authorUid, authorName, title, optA, optB, votes{uid:'A'|'B'}, timestamp}`،
/// والتصويت بكتابة `poll_battles/{id}/votes/{uid}`. تُعرض آخر 15 كالويب.
class BattlesScreen extends StatefulWidget {
  const BattlesScreen({
    super.key,
    required this.api,
    required this.profile,
    this.online = true,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  @override
  State<BattlesScreen> createState() => _BattlesScreenState();
}

class _BattlesScreenState extends State<BattlesScreen> {
  final _title = TextEditingController();
  final _optA = TextEditingController();
  final _optB = TextEditingController();
  List<Map<String, dynamic>> _battles = [];
  bool _loading = true;
  bool _creating = false;
  bool _online = true;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _online = widget.online;
    _load();
    _timer = Timer.periodic(const Duration(seconds: 10), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _title.dispose();
    _optA.dispose();
    _optB.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final data = await widget.api.getCached('poll_battles',
        query: {'orderBy': r'"$key"', 'limitToLast': '15'});
    if (!mounted) return;
    setState(() {
      _online = widget.api.lastFetchOk;
      _loading = false;
      _battles = _listFromMap(data);
    });
  }

  Future<void> _create() async {
    final title = _title.text.trim();
    final a = _optA.text.trim();
    final b = _optB.text.trim();
    if (title.isEmpty || a.isEmpty || b.isEmpty) {
      _snack(context, '⚠️ اكتب عنوان المواجهة والاختيارين');
      return;
    }
    if (_creating || widget.api.uid == null) return;
    setState(() => _creating = true);
    try {
      await widget.api.push('poll_battles', {
        'authorUid': widget.api.uid,
        'authorName': widget.profile['nickname'] ?? 'مستخدم',
        'title': title,
        'optA': a,
        'optB': b,
        'votes': <String, dynamic>{},
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      });
      _title.clear();
      _optA.clear();
      _optB.clear();
      await _load();
      if (mounted) _snack(context, '⚔️ تم إطلاق المواجهة!');
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  Future<void> _vote(Map<String, dynamic> battle, String side) async {
    final uid = widget.api.uid;
    if (uid == null) return;
    setState(() {
      final votes = Map<String, dynamic>.from(
          (battle['votes'] as Map?)?.cast<String, dynamic>() ?? {});
      votes[uid] = side;
      battle['votes'] = votes;
    });
    try {
      await widget.api.put('poll_battles/${battle['id']}/votes/$uid', side);
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
      await _load();
    }
  }

  Widget _sideButton(Map<String, dynamic> b, String side, String label,
      int pct, int cnt, bool picked, Color accent) {
    return Expanded(
      child: InkWell(
        onTap: () => _vote(b, side),
        borderRadius: BorderRadius.circular(18),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            color: picked
                ? accent.withValues(alpha: 0.25)
                : Colors.black.withValues(alpha: 0.3),
            border: Border.all(
                color: picked
                    ? accent
                    : Colors.white.withValues(alpha: 0.15)),
          ),
          child: Column(children: [
            Text(label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold)),
            const SizedBox(height: 4),
            Text('$pct% ($cnt)${picked ? ' ✓' : ''}',
                style: TextStyle(
                    color: accent, fontWeight: FontWeight.w900)),
          ]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return _rtl(RefreshIndicator(
      onRefresh: _load,
      color: kPink,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
        children: [
          OfflineBanner(online: _online),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text('⚔️ المواجهات',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.w900)),
          ),
          Glass(
            radius: 24,
            padding: const EdgeInsets.all(16),
            child: Column(children: [
              TextField(
                  controller: _title,
                  style: _white,
                  decoration: _fieldDecoration('عنوان المواجهة')),
              const SizedBox(height: 10),
              Row(children: [
                Expanded(
                    child: TextField(
                        controller: _optA,
                        style: _white,
                        decoration: _fieldDecoration('الاختيار الأول'))),
                const SizedBox(width: 10),
                Expanded(
                    child: TextField(
                        controller: _optB,
                        style: _white,
                        decoration: _fieldDecoration('الاختيار الثاني'))),
              ]),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: _GradientButton(
                    label: '⚔️ إطلاق المواجهة',
                    onTap: _create,
                    busy: _creating),
              ),
            ]),
          ),
          const SizedBox(height: 16),
          if (_loading && _battles.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 50),
              child: Center(child: CircularProgressIndicator(color: kPink)),
            )
          else if (_battles.isEmpty)
            const _Empty('لا توجد مواجهات حالياً — ابدأ أول مواجهة!',
                icon: Icons.sports_martial_arts_outlined)
          else
            for (final b in _battles) ...[
              Builder(builder: (_) {
                final votes = (b['votes'] as Map?) ?? {};
                final total = votes.length;
                final cntA = votes.values.where((v) => v == 'A').length;
                final cntB = votes.values.where((v) => v == 'B').length;
                final pctA = total == 0 ? 50 : (cntA * 100 / total).round();
                final my = votes[widget.api.uid];
                return Glass(
                  radius: 22,
                  padding: const EdgeInsets.all(14),
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          Expanded(
                            child: Text('⚔️ ${_str(b['title'])}',
                                style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w900)),
                          ),
                          Text('$total صوت', style: _white54),
                        ]),
                        if (_str(b['authorName']).isNotEmpty)
                          Text('بواسطة ${_str(b['authorName'])} • ${timeAgo(b['timestamp'])}',
                              style: _white54),
                        const SizedBox(height: 10),
                        Row(children: [
                          _sideButton(b, 'A', _str(b['optA']), pctA, cntA,
                              my == 'A', kPink),
                          const SizedBox(width: 10),
                          _sideButton(b, 'B', _str(b['optB']),
                              total == 0 ? 50 : 100 - pctA, cntB, my == 'B',
                              const Color(0xFF22D3EE)),
                        ]),
                      ]),
                );
              }),
              const SizedBox(height: 12),
            ],
        ],
      ),
    ));
  }
}

// ------------------------------------------------- 5) كبسولات الزمن

/// كبسولات `time_capsules/{uid}` بنفس صيغة الويب:
/// `{text, unlockAt, createdAt}` ومدد الويب 24 ساعة / 3 أيام / أسبوع.
/// النص مخفي في الواجهة حتى موعد الفتح (كلا الويب تماماً).
class CapsulesScreen extends StatefulWidget {
  const CapsulesScreen({
    super.key,
    required this.api,
    this.profile = const {},
    this.online = true,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  @override
  State<CapsulesScreen> createState() => _CapsulesScreenState();
}

class _CapsulesScreenState extends State<CapsulesScreen> {
  final _msg = TextEditingController();
  int _hours = 24;
  List<Map<String, dynamic>> _capsules = [];
  bool _loading = true;
  bool _creating = false;
  bool _online = true;

  static const _durations = <int, String>{
    24: 'تفتح بعد 24 ساعة',
    72: 'تفتح بعد 3 أيام',
    168: 'تفتح بعد أسبوع',
  };

  @override
  void initState() {
    super.initState();
    _online = widget.online;
    _load();
  }

  @override
  void dispose() {
    _msg.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final uid = widget.api.uid;
    if (uid == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    final data = await widget.api.getCached('time_capsules/$uid');
    if (!mounted) return;
    setState(() {
      _online = widget.api.lastFetchOk;
      _loading = false;
      _capsules = _listFromMap(data, timeKey: 'createdAt');
    });
  }

  Future<void> _create() async {
    final msg = _msg.text.trim();
    if (msg.isEmpty) {
      _snack(context, '⚠️ اكتب رسالة الكبسولة أولاً');
      return;
    }
    if (_creating || widget.api.uid == null) return;
    setState(() => _creating = true);
    try {
      final now = DateTime.now().millisecondsSinceEpoch;
      await widget.api.push('time_capsules/${widget.api.uid}', {
        'text': msg,
        'unlockAt': now + _hours * 60 * 60 * 1000,
        'createdAt': now,
      });
      _msg.clear();
      await _load();
      if (mounted) {
        _snack(context, '⏳ تم إغلاق الكبسولة — ستفتح بعد $_hours ساعة!');
      }
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now().millisecondsSinceEpoch;
    return _rtl(RefreshIndicator(
      onRefresh: _load,
      color: kPink,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
        children: [
          OfflineBanner(online: _online),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Text('⏳ كبسولة الزمن',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.w900)),
          ),
          Glass(
            radius: 24,
            padding: const EdgeInsets.all(16),
            child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: _msg,
                    style: _white,
                    maxLines: 3,
                    decoration: _fieldDecoration(
                        'اكتب رسالة لنفسك في المستقبل...'),
                  ),
                  const SizedBox(height: 12),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final e in _durations.entries)
                      ChoiceChip(
                        label: Text(e.value),
                        selected: _hours == e.key,
                        onSelected: (_) => setState(() => _hours = e.key),
                        selectedColor: kPink.withValues(alpha: 0.35),
                        backgroundColor:
                            Colors.white.withValues(alpha: 0.08),
                        labelStyle: _white,
                        side: BorderSide(
                            color: _hours == e.key
                                ? kPink
                                : Colors.white.withValues(alpha: 0.2)),
                      ),
                  ]),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: _GradientButton(
                        label: 'قفل الكبسولة 🔒',
                        onTap: _create,
                        busy: _creating),
                  ),
                ]),
          ),
          const SizedBox(height: 16),
          if (_loading && _capsules.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 50),
              child: Center(child: CircularProgressIndicator(color: kPink)),
            )
          else if (_capsules.isEmpty)
            const _Empty('لا توجد كبسولات زمن حالياً',
                icon: Icons.hourglass_empty)
          else
            for (final c in _capsules) ...[
              Builder(builder: (_) {
                final unlockAt = _int(c['unlockAt']);
                final unlocked = now >= unlockAt;
                final remHrs =
                    ((unlockAt - now) / 3600000).ceil().clamp(1, 1 << 30);
                return Glass(
                  radius: 22,
                  padding: const EdgeInsets.all(14),
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          Expanded(
                            child: Text(
                              unlocked
                                  ? '🔓 كبسولة مفتوحة!'
                                  : '🔒 تفتح بعد $remHrs ساعة',
                              style: TextStyle(
                                  color: unlocked
                                      ? Colors.greenAccent
                                      : const Color(0xFF38BDF8),
                                  fontWeight: FontWeight.w900),
                            ),
                          ),
                          Text(timeAgo(c['createdAt']), style: _white54),
                        ]),
                        const SizedBox(height: 6),
                        Text(
                          unlocked
                              ? _str(c['text'])
                              : '•••••••••••••• (مشفرة حتى موعد الفتح)',
                          style: const TextStyle(
                              color: Colors.white, height: 1.5),
                        ),
                      ]),
                );
              }),
              const SizedBox(height: 12),
            ],
        ],
      ),
    ));
  }
}

// ------------------------------------------------- 6) سؤال اليوم

/// كارت سؤال اليوم: يقرأ `daily_question` (نص مباشر أو `{question|text}`
/// كما في الويب) مع نفس الأسئلة الاحتياطية الثلاثة ونفس اختيار اليوم عند
/// غيابه/انقطاع النت. الإجابة تُنشر كمنشور بنفس نص الويب التمهيدي:
/// `💬 سؤال اليوم: {q}\nإجابتي: {answer}` عبر [NxlApi.createPost].
class DailyQuestionCard extends StatefulWidget {
  const DailyQuestionCard({
    super.key,
    required this.api,
    required this.profile,
    this.onAnswered,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final VoidCallback? onAnswered;

  static const fallbackQuestions = [
    'لو تقدر تغير حاجة واحدة في يومك النهاردة، هتكون إيه؟',
    'أكتر قرار أخدته الفترة دي وفرّق معاك إيه؟',
    'إيه الحاجة البسيطة اللي بتحسن مودك فوراً؟',
  ];

  @override
  State<DailyQuestionCard> createState() => _DailyQuestionCardState();
}

class _DailyQuestionCardState extends State<DailyQuestionCard> {
  final _answer = TextEditingController();
  String _question = '';
  bool _loading = true;
  bool _publishing = false;

  String get _fallback {
    final dayIdx = (DateTime.now().millisecondsSinceEpoch ~/ 86400000) %
        DailyQuestionCard.fallbackQuestions.length;
    return DailyQuestionCard.fallbackQuestions[dayIdx];
  }

  @override
  void initState() {
    super.initState();
    _question = _fallback;
    _load();
  }

  @override
  void dispose() {
    _answer.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final data = await widget.api.getCached('daily_question');
    if (!mounted) return;
    var q = '';
    if (data is String) {
      q = data.trim();
    } else if (data is Map) {
      q = _str(data['question'] ?? data['text']).trim();
    }
    setState(() {
      _loading = false;
      if (q.isNotEmpty) _question = q;
    });
  }

  Future<void> _publish() async {
    final answer = _answer.text.trim();
    if (answer.isEmpty || _publishing) {
      if (answer.isEmpty) _snack(context, '⚠️ اكتب إجابتك الأول');
      return;
    }
    setState(() => _publishing = true);
    try {
      await widget.api.createPost(
          widget.profile, '💬 سؤال اليوم: $_question\nإجابتي: $answer');
      _answer.clear();
      widget.onAnswered?.call();
      if (mounted) _snack(context, '✅ اتنشرت إجابتك على سؤال اليوم');
    } catch (e) {
      if (mounted) _snack(context, _friendlyError(e));
    } finally {
      if (mounted) setState(() => _publishing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return _rtl(Glass(
      radius: 26,
      padding: const EdgeInsets.all(18),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Row(children: [
          Icon(Icons.wb_sunny_outlined, color: kOrange, size: 20),
          SizedBox(width: 8),
          Text('سؤال اليوم',
              style: TextStyle(
                  color: Colors.white,
                  fontSize: 16,
                  fontWeight: FontWeight.w900)),
        ]),
        const SizedBox(height: 10),
        if (_loading)
          const LinearProgressIndicator(color: kPink)
        else
          Text(_question,
              style: const TextStyle(
                  color: Colors.white, fontSize: 17, height: 1.55)),
        const SizedBox(height: 12),
        TextField(
          controller: _answer,
          style: _white,
          maxLines: 2,
          decoration: _fieldDecoration('إجابتك...'),
        ),
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: _GradientButton(
              label: 'نشر الإجابة', onTap: _publish, busy: _publishing),
        ),
      ]),
    ));
  }
}
