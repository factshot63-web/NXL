import 'dart:async';
import 'dart:convert';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';

import 'api.dart';
import 'create.dart';
import 'glass.dart';

void _snack(BuildContext context, String msg) {
  if (!context.mounted) return;
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
}

Future<void> _copy(BuildContext context, String text, String msg) async {
  await Clipboard.setData(ClipboardData(text: text));
  _snack(context, msg);
}

// ---------------------------------------------------------------- Login
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api, required this.onSignedIn});
  final NxlApi api;
  final VoidCallback onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _nickname = TextEditingController();
  final _username = TextEditingController();
  final _bio = TextEditingController();
  bool _busy = false;
  bool _signup = false;
  String _gender = 'male';
  String? _error;
  String? _info;

  @override
  void dispose() {
    for (final c in [_email, _password, _nickname, _username, _bio]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      if (_signup) {
        if (_nickname.text.trim().length < 2 ||
            _nickname.text.trim().length > 24) {
          throw NxlException('INVALID_NICKNAME');
        }
        await widget.api.signUp(
          email: _email.text,
          password: _password.text,
          nickname: _nickname.text,
          username: _username.text,
          gender: _gender,
          bio: _bio.text,
        );
      } else {
        await widget.api.signIn(_email.text, _password.text);
      }
      widget.onSignedIn();
    } catch (e) {
      if (mounted) setState(() => _error = _friendly('$e'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _forgot() async {
    if (_email.text.trim().isEmpty) {
      setState(() => _error = 'اكتب بريدك أو اليوزرنيم الأول');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _info = null;
    });
    try {
      await widget.api.sendPasswordReset(_email.text);
      if (mounted) {
        setState(() => _info = 'تم إرسال رابط الاستعادة لبريدك 📧');
      }
    } catch (e) {
      if (mounted) setState(() => _error = _friendly('$e'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _friendly(String e) {
    if (e.contains('INVALID_LOGIN_CREDENTIALS') ||
        e.contains('INVALID_PASSWORD') ||
        e.contains('EMAIL_NOT_FOUND')) {
      return 'الإيميل/اليوزرنيم أو كلمة السر غلط';
    }
    if (e.contains('EMAIL_EXISTS')) return 'البريد الإلكتروني مستخدم بالفعل';
    if (e.contains('WEAK_PASSWORD'))
      return 'كلمة السر ضعيفة (6 أحرف على الأقل)';
    if (e.contains('INVALID_EMAIL')) return 'صيغة البريد الإلكتروني غير صحيحة';
    if (e.contains('INVALID_USERNAME')) {
      return 'اليوزرنيم إنجليزي وأرقام فقط (3-20)';
    }
    if (e.contains('INVALID_NICKNAME')) return 'اللقب من 2 إلى 24 حرفاً';
    if (e.contains('USERNAME_TAKEN_CREATED')) {
      return 'تم إنشاء الحساب بس اليوزرنيم محجوز — سجّل دخول واختر غيره من الويب';
    }
    if (e.contains('USERNAME_TAKEN')) return 'اسم المستخدم محجوز، اختر غيره';
    if (e.contains('SocketException') || e.contains('Failed host')) {
      return 'مفيش اتصال بالنت';
    }
    return 'حصلت مشكلة، حاول تاني';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: NxlBackground(
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Glass(
                radius: 32,
                padding: const EdgeInsets.all(28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ShaderMask(
                      shaderCallback: (r) =>
                          const LinearGradient(colors: [kPink, kOrange])
                              .createShader(r),
                      child: const Text('NXL',
                          style: TextStyle(
                              fontSize: 56,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                              letterSpacing: 2)),
                    ),
                    const Text('المنصة الاجتماعية المتكاملة',
                        style: TextStyle(color: Colors.white70)),
                    const SizedBox(height: 28),
                    if (_signup) ...[
                      _field(_nickname, 'اللقب (اسمك الظاهر)',
                          Icons.person_outline),
                      const SizedBox(height: 14),
                      _field(_username, 'اليوزرنيم @username',
                          Icons.alternate_email),
                      const SizedBox(height: 14),
                      Row(children: [
                        Expanded(child: _genderChip('male', 'ذكر ♂️')),
                        const SizedBox(width: 10),
                        Expanded(child: _genderChip('female', 'أنثى ♀️')),
                      ]),
                      const SizedBox(height: 14),
                      _field(_bio, 'نبذة عنك (اختياري)', Icons.notes_outlined),
                      const SizedBox(height: 14),
                    ],
                    _field(
                        _email,
                        _signup
                            ? 'البريد الإلكتروني'
                            : 'البريد الإلكتروني أو اليوزرنيم',
                        Icons.mail_outline,
                        keyboard: TextInputType.emailAddress),
                    const SizedBox(height: 14),
                    _field(_password, 'كلمة السر', Icons.lock_outline,
                        obscure: true),
                    if (_error != null) ...[
                      const SizedBox(height: 14),
                      Text(_error!,
                          style: const TextStyle(color: Colors.redAccent)),
                    ],
                    if (_info != null) ...[
                      const SizedBox(height: 14),
                      Text(_info!,
                          style: const TextStyle(color: Colors.greenAccent)),
                    ],
                    const SizedBox(height: 22),
                    SizedBox(
                      width: double.infinity,
                      height: 54,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(18),
                          gradient:
                              const LinearGradient(colors: [kPink, kOrange]),
                          boxShadow: [
                            BoxShadow(
                                color: kPink.withValues(alpha: 0.45),
                                blurRadius: 22,
                                offset: const Offset(0, 8)),
                          ],
                        ),
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(18),
                            onTap: _busy ? null : _submit,
                            child: Center(
                              child: _busy
                                  ? const SizedBox(
                                      width: 24,
                                      height: 24,
                                      child: CircularProgressIndicator(
                                          color: Colors.white, strokeWidth: 3))
                                  : Text(_signup ? 'إنشاء حساب' : 'دخول',
                                      style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 18,
                                          fontWeight: FontWeight.bold)),
                            ),
                          ),
                        ),
                      ),
                    ),
                    if (!_signup)
                      TextButton(
                        onPressed: _busy ? null : _forgot,
                        child: const Text('نسيت كلمة السر؟',
                            style: TextStyle(color: Colors.white70)),
                      ),
                    TextButton(
                      onPressed: _busy
                          ? null
                          : () => setState(() {
                                _signup = !_signup;
                                _error = null;
                                _info = null;
                              }),
                      child: Text(
                          _signup
                              ? 'عندك حساب؟ سجّل دخول'
                              : 'لسه جديد؟ اعمل حساب',
                          style: const TextStyle(
                              color: kPink, fontWeight: FontWeight.bold)),
                    ),
                    const Text('نفس حسابك على موقع NXL',
                        style: TextStyle(color: Colors.white54, fontSize: 13)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _genderChip(String value, String label) {
    final selected = _gender == value;
    return InkWell(
      onTap: () => setState(() => _gender = value),
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          gradient:
              selected ? const LinearGradient(colors: [kPink, kOrange]) : null,
          color: selected ? null : Colors.white.withValues(alpha: 0.08),
          border: Border.all(color: Colors.white.withValues(alpha: 0.2)),
        ),
        child: Text(label,
            style: TextStyle(
                color: selected ? Colors.white : Colors.white70,
                fontWeight: FontWeight.bold)),
      ),
    );
  }

  Widget _field(TextEditingController c, String hint, IconData icon,
      {bool obscure = false, TextInputType? keyboard}) {
    return TextField(
      controller: c,
      obscureText: obscure,
      keyboardType: keyboard,
      style: const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(color: Colors.white54),
        prefixIcon: Icon(icon, color: Colors.white70),
        filled: true,
        fillColor: Colors.white.withValues(alpha: 0.08),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(18),
          borderSide: const BorderSide(color: kPink),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Home
class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.api,
    required this.profile,
    required this.online,
    this.header,
    this.onOpenProfile,
    this.onOpenActivity,
    this.onOpenTools,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  /// Stories bar + daily question, injected by the shell (avoids import cycle).
  final Widget? header;
  final void Function(String uid)? onOpenProfile;
  final VoidCallback? onOpenActivity;
  final VoidCallback? onOpenTools;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<Map<String, dynamic>> _posts = [];
  bool _loading = true;
  String _query = '';
  int _filter = 0; // 0 الكل، 1 الأكثر تفاعلاً، 2 المحفوظة

  Set<String> get _saved =>
      (widget.api.prefs.getStringList('saved_post_ids') ?? []).toSet();

  List<Map<String, dynamic>> get _visible {
    var list = _posts.where((post) {
      if (_filter == 2 && !_saved.contains(post['id'])) return false;
      if (_query.isEmpty) return true;
      final q = _query.toLowerCase();
      return '${post['text'] ?? ''}'.toLowerCase().contains(q) ||
          '${post['nickname'] ?? ''}'.toLowerCase().contains(q) ||
          '${post['username'] ?? ''}'.toLowerCase().contains(q);
    }).toList();
    if (_filter == 1) {
      list.sort((a, b) => (mapCount(b['likes']) + mapCount(b['comments']))
          .compareTo(mapCount(a['likes']) + mapCount(a['comments'])));
    }
    return list;
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final posts = await widget.api.posts();
    if (mounted) {
      setState(() {
        _posts = posts;
        _loading = false;
      });
    }
  }

  Future<void> _compose() async {
    final controller = TextEditingController();
    final text = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom,
            left: 16,
            right: 16,
            top: 16),
        child: Glass(
          radius: 28,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: controller,
                autofocus: true,
                maxLines: 4,
                style: const TextStyle(color: Colors.white),
                decoration: const InputDecoration(
                  hintText: 'بتفكر في إيه؟',
                  hintStyle: TextStyle(color: Colors.white54),
                  border: InputBorder.none,
                ),
              ),
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: kPink),
                  onPressed: () => Navigator.pop(ctx, controller.text.trim()),
                  child: const Text('نشر'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (text == null || text.isEmpty) return;
    try {
      await widget.api.createPost(widget.profile, text);
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('النشر محتاج نت، حاول تاني')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        RefreshIndicator(
          onRefresh: _load,
          color: kPink,
          child: _loading
              ? const Center(child: CircularProgressIndicator(color: kPink))
              : _posts.isEmpty
                  ? ListView(children: const [
                      SizedBox(height: 200),
                      Center(
                          child: Text('مفيش منشورات لسه',
                              style: TextStyle(color: Colors.white70))),
                    ])
                  : ListView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                      itemCount: _visible.length + 1,
                      itemBuilder: (ctx, i) {
                        if (i == 0) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              OfflineBanner(online: widget.online),
                              Padding(
                                padding:
                                    const EdgeInsets.symmetric(vertical: 12),
                                child: Row(children: [
                                  const Expanded(
                                    child: Text('الرئيسية',
                                        style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 30,
                                            fontWeight: FontWeight.w900)),
                                  ),
                                  if (widget.onOpenTools != null)
                                    IconButton(
                                      icon: const Icon(Icons.grid_view_rounded,
                                          color: Colors.white),
                                      tooltip: 'الأدوات والمزيد',
                                      onPressed: widget.onOpenTools,
                                    ),
                                  if (widget.onOpenActivity != null)
                                    IconButton(
                                      icon: const Icon(
                                          Icons.notifications_none_rounded,
                                          color: Colors.white),
                                      tooltip: 'النشاط',
                                      onPressed: widget.onOpenActivity,
                                    ),
                                ]),
                              ),
                              if (widget.header != null) widget.header!,
                              const SizedBox(height: 12),
                              Glass(
                                radius: 999,
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 2),
                                child: TextField(
                                  onChanged: (v) =>
                                      setState(() => _query = v.trim()),
                                  style: const TextStyle(color: Colors.white),
                                  decoration: const InputDecoration(
                                    hintText: 'دوّر في المنشورات…',
                                    hintStyle: TextStyle(color: Colors.white54),
                                    prefixIcon: Icon(Icons.search,
                                        color: Colors.white70),
                                    border: InputBorder.none,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 10),
                              Row(children: [
                                for (final (idx, label) in [
                                  (0, 'الأحدث'),
                                  (1, 'الأكثر تفاعلاً 🔥'),
                                  (2, 'المحفوظة 🔖'),
                                ]) ...[
                                  ChoiceChip(
                                    label: Text(label),
                                    selected: _filter == idx,
                                    selectedColor: kPink,
                                    backgroundColor:
                                        Colors.white.withValues(alpha: 0.1),
                                    labelStyle: TextStyle(
                                        color: _filter == idx
                                            ? Colors.white
                                            : Colors.white70),
                                    onSelected: (_) =>
                                        setState(() => _filter = idx),
                                  ),
                                  const SizedBox(width: 8),
                                ],
                              ]),
                              const SizedBox(height: 16),
                              if (_visible.isEmpty)
                                const Padding(
                                  padding: EdgeInsets.only(top: 60),
                                  child: Center(
                                      child: Text('مفيش منشورات هنا لسه',
                                          style: TextStyle(
                                              color: Colors.white70))),
                                ),
                            ],
                          );
                        }
                        return _PostCard(
                          api: widget.api,
                          profile: widget.profile,
                          post: _visible[i - 1],
                          onOpenProfile: widget.onOpenProfile,
                          onDeleted: _load,
                        );
                      },
                    ),
        ),
        PositionedDirectional(
          bottom: 104,
          end: 18,
          child: FloatingActionButton(
            backgroundColor: kPink,
            onPressed: _compose,
            child: const Icon(Icons.edit, color: Colors.white),
          ),
        ),
      ],
    );
  }
}

class _PostCard extends StatefulWidget {
  const _PostCard({
    required this.api,
    required this.profile,
    required this.post,
    this.onOpenProfile,
    this.onDeleted,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final Map<String, dynamic> post;
  final void Function(String uid)? onOpenProfile;
  final VoidCallback? onDeleted;

  @override
  State<_PostCard> createState() => _PostCardState();
}

class _PostCardState extends State<_PostCard> {
  late bool _liked;
  late int _likes;
  bool _saved = false;

  bool get _mine => widget.post['userId'] == widget.api.uid;

  @override
  void initState() {
    super.initState();
    final likes = widget.post['likes'];
    _liked = likes is Map && likes.containsKey(widget.api.uid);
    _likes = mapCount(likes);
    _saved = (widget.api.prefs.getStringList('saved_post_ids') ?? [])
        .contains(widget.post['id']);
  }

  Future<void> _toggleSaved() async {
    final ids =
        (widget.api.prefs.getStringList('saved_post_ids') ?? []).toSet();
    setState(() => _saved = !_saved);
    if (_saved) {
      ids.add('${widget.post['id']}');
    } else {
      ids.remove('${widget.post['id']}');
    }
    await widget.api.prefs.setStringList('saved_post_ids', ids.toList());
    _snack(context, _saved ? 'اتحفظ المنشور 🔖' : 'اتشال من المحفوظة');
  }

  Future<void> _report() async {
    const reasons = ['محتوى مسيء', 'تحرش أو إزعاج', 'سبام', 'أخرى'];
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => SimpleDialog(
        backgroundColor: const Color(0xFF1B1226),
        title: const Text('إبلاغ عن المنشور',
            style: TextStyle(color: Colors.white)),
        children: [
          for (final r in reasons)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, r),
              child: Text(r, style: const TextStyle(color: Colors.white70)),
            ),
        ],
      ),
    );
    if (reason == null) return;
    try {
      await widget.api.report(
        targetUid: '${widget.post['userId'] ?? ''}',
        targetType: 'post',
        targetId: '${widget.post['id']}',
        reason: reason,
      );
      _snack(context, 'تم إرسال البلاغ، شكراً 🚩');
    } catch (_) {
      _snack(context, 'معرفناش نبعت البلاغ — اتأكد من النت');
    }
  }

  Future<void> _delete() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('حذف المنشور؟'),
        content: const Text('هيتمسح نهائياً ومش هيرجع.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('إلغاء')),
          TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child:
                  const Text('حذف', style: TextStyle(color: Colors.redAccent))),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.deletePost('${widget.post['id']}');
      _snack(context, 'اتحذف المنشور');
      widget.onDeleted?.call();
    } catch (_) {
      _snack(context, 'معرفناش نحذف — اتأكد من النت');
    }
  }

  Future<void> _toggle() async {
    setState(() {
      _liked = !_liked;
      _likes += _liked ? 1 : -1;
    });
    try {
      await widget.api
          .toggleLike('posts', widget.post['id'] as String, !_liked);
    } catch (_) {
      if (mounted) {
        setState(() {
          _liked = !_liked;
          _likes += _liked ? 1 : -1;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.post;
    final image = p['imageUrl'] as String?;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Glass(
        radius: 28,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                InkWell(
                  onTap: () =>
                      widget.onOpenProfile?.call('${p['userId'] ?? ''}'),
                  child: Avatar(
                      url: p['avatarUrl'] as String?,
                      name: '${p['nickname'] ?? ''}'),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        Flexible(
                          child: Text('${p['nickname'] ?? 'مستخدم'}',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16)),
                        ),
                        if (p['isVerified'] == true)
                          const Padding(
                            padding: EdgeInsetsDirectional.only(start: 4),
                            child: Icon(Icons.verified, color: kPink, size: 16),
                          ),
                      ]),
                      Text(
                          '@${p['username'] ?? ''} • ${timeAgo(p['timestamp'])}',
                          style: const TextStyle(
                              color: Colors.white54, fontSize: 12)),
                    ],
                  ),
                ),
              ],
            ),
            if ((p['text'] as String? ?? '').isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(p['text'] as String,
                  style: const TextStyle(
                      color: Colors.white, fontSize: 16, height: 1.5)),
            ],
            if ((p['moodTag'] as String? ?? '').isNotEmpty) ...[
              const SizedBox(height: 8),
              Text('${p['moodTag']}',
                  style: const TextStyle(color: kOrange, fontSize: 13)),
            ],
            if (image != null && image.isNotEmpty) ...[
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: image.startsWith('http')
                    ? CachedNetworkImage(imageUrl: image, fit: BoxFit.cover)
                    : _dataImage(image),
              ),
            ],
            const SizedBox(height: 14),
            Row(
              children: [
                _action(
                  _liked ? Icons.favorite : Icons.favorite_border,
                  '$_likes',
                  _liked ? kPink : Colors.white70,
                  _toggle,
                ),
                const SizedBox(width: 18),
                _action(
                    Icons.chat_bubble_outline,
                    '${mapCount(p['comments'])}',
                    Colors.white70,
                    () => PostCommentsSheet.show(context,
                        api: widget.api,
                        profile: widget.profile,
                        postId: '${p['id']}',
                        post: p)),
                const SizedBox(width: 18),
                _action(_saved ? Icons.bookmark : Icons.bookmark_border, '',
                    _saved ? kOrange : Colors.white70, _toggleSaved),
                const SizedBox(width: 18),
                _action(
                    Icons.share_outlined,
                    '',
                    Colors.white70,
                    () => _copy(
                        context,
                        '${p['text'] ?? ''}\n— @${p['username'] ?? ''} على NXL',
                        'اتنسخ المنشور للمشاركة 📋')),
                const Spacer(),
                if (_mine)
                  _action(Icons.delete_outline, '', Colors.redAccent, _delete)
                else
                  _action(Icons.flag_outlined, '', Colors.white54, _report),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _dataImage(String data) {
    try {
      final bytes = base64Decode(data.substring(data.indexOf(',') + 1));
      return Image.memory(bytes, fit: BoxFit.cover);
    } catch (_) {
      return const SizedBox.shrink();
    }
  }

  Widget _action(IconData icon, String label, Color color, VoidCallback? tap) {
    return InkWell(
      onTap: tap,
      borderRadius: BorderRadius.circular(20),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        child: Row(children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(width: 6),
          Text(label, style: TextStyle(color: color)),
        ]),
      ),
    );
  }
}

// ---------------------------------------------------------------- Reels
class ReelsScreen extends StatefulWidget {
  const ReelsScreen({
    super.key,
    required this.api,
    required this.online,
    this.profile = const {},
    this.active = true,
  });
  final NxlApi api;
  final bool online;
  final Map<String, dynamic> profile;

  /// False when another tab is showing, so videos pause.
  final bool active;

  @override
  State<ReelsScreen> createState() => _ReelsScreenState();
}

class _ReelsScreenState extends State<ReelsScreen> {
  List<Map<String, dynamic>> _reels = [];
  bool _loading = true;
  int _current = 0;
  int _sort = 0; // 0 لك، 1 الأحدث، 2 تريند

  List<Map<String, dynamic>> get _sorted {
    final list = [..._reels];
    int views(Map<String, dynamic> r) => (r['views'] as num?)?.toInt() ?? 0;
    switch (_sort) {
      case 1:
        list.sort((a, b) => ((b['timestamp'] as num?) ?? 0)
            .compareTo((a['timestamp'] as num?) ?? 0));
      case 2:
        list.sort((a, b) => views(b).compareTo(views(a)));
      default:
        list.sort((a, b) => (mapCount(b['likes']) * 3 + views(b))
            .compareTo(mapCount(a['likes']) * 3 + views(a)));
    }
    return list;
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final reels = await widget.api.reels();
    if (mounted) {
      setState(() {
        _reels = reels
            .where((r) => (r['videoUrl'] as String? ?? '').startsWith('http'))
            .toList();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator(color: kPink));
    }
    final reels = _sorted;
    return Stack(
      children: [
        if (reels.isEmpty)
          Center(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              OfflineBanner(online: widget.online),
              const SizedBox(height: 16),
              const Text('مفيش ريلزات لسه',
                  style: TextStyle(color: Colors.white70, fontSize: 17)),
            ]),
          )
        else
          PageView.builder(
            scrollDirection: Axis.vertical,
            itemCount: reels.length,
            onPageChanged: (i) => setState(() => _current = i),
            itemBuilder: (ctx, i) => _ReelPage(
              api: widget.api,
              profile: widget.profile,
              reel: reels[i],
              active: widget.active && i == _current,
              onDeleted: _load,
            ),
          ),
        PositionedDirectional(
          top: 10,
          start: 12,
          end: 12,
          child: Row(children: [
            for (final (idx, label) in [
              (0, '🔥 لك'),
              (1, '🆕 الأحدث'),
              (2, '⚡ تريند')
            ]) ...[
              ChoiceChip(
                label: Text(label),
                selected: _sort == idx,
                selectedColor: kPink,
                backgroundColor: Colors.black.withValues(alpha: 0.45),
                labelStyle: TextStyle(
                    color: _sort == idx ? Colors.white : Colors.white70),
                onSelected: (_) => setState(() {
                  _sort = idx;
                  _current = 0;
                }),
              ),
              const SizedBox(width: 8),
            ],
            const Spacer(),
            IconButton(
              icon: const Icon(Icons.refresh, color: Colors.white),
              tooltip: 'تحديث',
              onPressed: _load,
            ),
            IconButton(
              icon: const Icon(Icons.add_circle_outline, color: Colors.white),
              tooltip: 'رفع ريل',
              onPressed: () => ReelUploadSheet.show(context,
                  api: widget.api, profile: widget.profile, onPublished: _load),
            ),
          ]),
        ),
      ],
    );
  }
}

class _ReelPage extends StatefulWidget {
  const _ReelPage({
    required this.api,
    required this.profile,
    required this.reel,
    required this.active,
    this.onDeleted,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final Map<String, dynamic> reel;
  final bool active;
  final VoidCallback? onDeleted;

  @override
  State<_ReelPage> createState() => _ReelPageState();
}

class _ReelPageState extends State<_ReelPage> {
  VideoPlayerController? _controller;
  bool _muted = false;
  bool _viewCounted = false;
  late bool _liked;
  late int _likes;

  bool get _mine => widget.reel['userId'] == widget.api.uid;

  void _countView() {
    if (_viewCounted || !widget.active) return;
    _viewCounted = true;
    widget.api.incrementReelViews(
        '${widget.reel['id']}', (widget.reel['views'] as num?)?.toInt() ?? 0);
  }

  @override
  void initState() {
    super.initState();
    final likes = widget.reel['likes'];
    _liked = likes is Map && likes.containsKey(widget.api.uid);
    _likes = mapCount(likes);
    _countView();
    _init();
  }

  Future<void> _init() async {
    final c = VideoPlayerController.networkUrl(
        Uri.parse(widget.reel['videoUrl'] as String));
    _controller = c;
    try {
      await c.initialize();
      await c.setLooping(true);
      if (widget.active) await c.play();
      if (mounted) setState(() {});
    } catch (_) {}
  }

  @override
  void didUpdateWidget(_ReelPage old) {
    super.didUpdateWidget(old);
    final c = _controller;
    if (c == null || !c.value.isInitialized) return;
    if (widget.active) {
      _countView();
      c.play();
    } else {
      c.pause();
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  Future<void> _toggleLike() async {
    setState(() {
      _liked = !_liked;
      _likes += _liked ? 1 : -1;
    });
    try {
      await widget.api
          .toggleLike('reels', widget.reel['id'] as String, !_liked);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final r = widget.reel;
    final c = _controller;
    return Stack(
      fit: StackFit.expand,
      children: [
        const ColoredBox(color: Colors.black),
        if (c != null && c.value.isInitialized)
          FittedBox(
            fit: BoxFit.cover,
            child: SizedBox(
              width: c.value.size.width,
              height: c.value.size.height,
              child: VideoPlayer(c),
            ),
          )
        else
          const Center(child: CircularProgressIndicator(color: kPink)),
        GestureDetector(
          onTap: () {
            if (c == null) return;
            setState(() => _muted = !_muted);
            c.setVolume(_muted ? 0 : 1);
          },
          onDoubleTap: _toggleLike,
        ),
        PositionedDirectional(
          start: 16,
          end: 90,
          bottom: 116,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(children: [
                Avatar(
                    url: r['avatarUrl'] as String?,
                    name: '${r['nickname'] ?? ''}',
                    size: 38),
                const SizedBox(width: 10),
                Text('@${r['username'] ?? r['nickname'] ?? ''}',
                    style: const TextStyle(
                        color: Colors.white, fontWeight: FontWeight.bold)),
              ]),
              if ((r['caption'] as String? ?? '').isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(r['caption'] as String,
                    style: const TextStyle(color: Colors.white, height: 1.4)),
              ],
            ],
          ),
        ),
        PositionedDirectional(
          end: 14,
          bottom: 116,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _sideButton(_liked ? Icons.favorite : Icons.favorite_border,
                  '$_likes', _liked ? kPink : Colors.white, _toggleLike),
              const SizedBox(height: 18),
              _sideButton(
                  Icons.chat_bubble_outline,
                  '${mapCount(r['comments'])}',
                  Colors.white,
                  () => ReelCommentsSheet.show(context,
                      api: widget.api,
                      profile: widget.profile,
                      reelId: '${r['id']}')),
              const SizedBox(height: 18),
              _sideButton(Icons.remove_red_eye_outlined,
                  '${(r['views'] as num?)?.toInt() ?? 0}', Colors.white, null),
              const SizedBox(height: 18),
              _sideButton(
                  Icons.share_outlined,
                  '',
                  Colors.white,
                  () => _copy(
                      context,
                      '${r['caption'] ?? ''}\n${r['videoUrl'] ?? ''}',
                      'اتنسخ رابط الريل 📋')),
              if (_mine) ...[
                const SizedBox(height: 18),
                _sideButton(
                    Icons.delete_outline, '', Colors.redAccent, _deleteReel),
              ],
              const SizedBox(height: 18),
              _sideButton(
                  _muted ? Icons.volume_off : Icons.volume_up, '', Colors.white,
                  () {
                setState(() => _muted = !_muted);
                c?.setVolume(_muted ? 0 : 1);
              }),
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _deleteReel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('حذف الريل؟'),
        content: const Text('هيتمسح نهائياً ومش هيرجع.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('إلغاء')),
          TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child:
                  const Text('حذف', style: TextStyle(color: Colors.redAccent))),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.deleteReel('${widget.reel['id']}');
      _snack(context, 'اتحذف الريل');
      widget.onDeleted?.call();
    } catch (_) {
      _snack(context, 'معرفناش نحذف — اتأكد من النت');
    }
  }

  Widget _sideButton(
      IconData icon, String label, Color color, VoidCallback? tap) {
    return Column(children: [
      Glass(
        radius: 999,
        padding: const EdgeInsets.all(12),
        child: InkWell(
          onTap: tap,
          child: Icon(icon, color: color, size: 26),
        ),
      ),
      if (label.isNotEmpty) ...[
        const SizedBox(height: 4),
        Text(label,
            style: const TextStyle(
                color: Colors.white, fontWeight: FontWeight.bold)),
      ],
    ]);
  }
}

// ---------------------------------------------------------------- Chats
class ChatsScreen extends StatefulWidget {
  const ChatsScreen(
      {super.key,
      required this.api,
      required this.profile,
      required this.online});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

class _ChatsScreenState extends State<ChatsScreen> {
  List<Map<String, dynamic>> _chats = [];
  bool _loading = true;
  Timer? _timer;
  String _query = '';
  int _filter = 0; // 0 الأساسية، 1 المثبتة، 2 الأرشيف

  List<Map<String, dynamic>> get _visible {
    final list = _chats.where((c) {
      final archived = c['archived'] == true;
      if (_filter == 2 ? !archived : archived) return false;
      if (_filter == 1 && c['pinned'] != true) return false;
      if (_query.isEmpty) return true;
      final q = _query.toLowerCase();
      return '${c['targetNickname'] ?? ''}'.toLowerCase().contains(q) ||
          '${c['targetUsername'] ?? ''}'.toLowerCase().contains(q) ||
          '${c['lastMessage'] ?? ''}'.toLowerCase().contains(q);
    }).toList();
    list.sort((a, b) {
      final pin = (b['pinned'] == true ? 1 : 0) - (a['pinned'] == true ? 1 : 0);
      if (pin != 0) return pin;
      return ((b['lastMessageAt'] as num?) ?? 0)
          .compareTo((a['lastMessageAt'] as num?) ?? 0);
    });
    return list;
  }

  Future<void> _chatAction(Map<String, dynamic> c, String action) async {
    final target = '${c['targetUid'] ?? c['id']}';
    try {
      switch (action) {
        case 'pin':
          await widget.api.patch('users/${widget.api.uid}/chats/$target',
              {'pinned': c['pinned'] != true});
        case 'archive':
          await widget.api.patch('users/${widget.api.uid}/chats/$target',
              {'archived': c['archived'] != true});
        case 'delete':
          await widget.api.delete('users/${widget.api.uid}/chats/$target');
      }
      await _load();
    } catch (_) {
      _snack(context, 'معرفناش ننفذ — اتأكد من النت');
    }
  }

  void _chatMenu(Map<String, dynamic> c) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF1B1226),
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(
            leading: const Icon(Icons.push_pin_outlined, color: Colors.white),
            title: Text(
                c['pinned'] == true ? 'إلغاء التثبيت' : 'تثبيت المحادثة',
                style: const TextStyle(color: Colors.white)),
            onTap: () {
              Navigator.pop(ctx);
              _chatAction(c, 'pin');
            },
          ),
          ListTile(
            leading: const Icon(Icons.archive_outlined, color: Colors.white),
            title: Text(c['archived'] == true ? 'إخراج من الأرشيف' : 'أرشفة',
                style: const TextStyle(color: Colors.white)),
            onTap: () {
              Navigator.pop(ctx);
              _chatAction(c, 'archive');
            },
          ),
          ListTile(
            leading: const Icon(Icons.delete_outline, color: Colors.redAccent),
            title: const Text('حذف المحادثة من قائمتك',
                style: TextStyle(color: Colors.redAccent)),
            onTap: () {
              Navigator.pop(ctx);
              _chatAction(c, 'delete');
            },
          ),
        ]),
      ),
    );
  }

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 8), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final chats = await widget.api.chatList();
    if (mounted) {
      setState(() {
        _chats = chats;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      color: kPink,
      child: _loading
          ? const Center(child: CircularProgressIndicator(color: kPink))
          : ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
              itemCount: _visible.length + 1,
              itemBuilder: (ctx, i) {
                if (i == 0) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      OfflineBanner(online: widget.online),
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: Text('شاتاتي',
                            style: TextStyle(
                                color: Colors.white,
                                fontSize: 30,
                                fontWeight: FontWeight.w900)),
                      ),
                      Glass(
                        radius: 999,
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 2),
                        child: TextField(
                          onChanged: (v) => setState(() => _query = v.trim()),
                          style: const TextStyle(color: Colors.white),
                          decoration: const InputDecoration(
                            hintText: 'دوّر في محادثاتك…',
                            hintStyle: TextStyle(color: Colors.white54),
                            prefixIcon:
                                Icon(Icons.search, color: Colors.white70),
                            border: InputBorder.none,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Row(children: [
                        for (final (idx, label) in [
                          (0, 'الأساسية'),
                          (1, '📌 المثبتة'),
                          (2, 'الأرشيف'),
                        ]) ...[
                          ChoiceChip(
                            label: Text(label),
                            selected: _filter == idx,
                            selectedColor: kPink,
                            backgroundColor:
                                Colors.white.withValues(alpha: 0.1),
                            labelStyle: TextStyle(
                                color: _filter == idx
                                    ? Colors.white
                                    : Colors.white70),
                            onSelected: (_) => setState(() => _filter = idx),
                          ),
                          const SizedBox(width: 8),
                        ],
                      ]),
                      const SizedBox(height: 16),
                      if (_visible.isEmpty)
                        const Padding(
                          padding: EdgeInsets.only(top: 80),
                          child: Center(
                              child: Text('مفيش محادثات هنا لسه',
                                  style: TextStyle(color: Colors.white70))),
                        ),
                    ],
                  );
                }
                final c = _visible[i - 1];
                final unread = c['lastMessageRead'] == false &&
                    c['lastSenderUid'] != widget.api.uid;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Glass(
                    radius: 24,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 12),
                    child: InkWell(
                      onLongPress: () => _chatMenu(c),
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ConversationScreen(
                            api: widget.api,
                            profile: widget.profile,
                            targetUid:
                                c['targetUid'] as String? ?? c['id'] as String,
                            targetName: '${c['targetNickname'] ?? 'مستخدم'}',
                            targetAvatar: c['targetAvatarUrl'] as String?,
                          ),
                        ),
                      ),
                      child: Row(children: [
                        Avatar(
                            url: c['targetAvatarUrl'] as String?,
                            name: '${c['targetNickname'] ?? ''}',
                            size: 54),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                  '${c['pinned'] == true ? '📌 ' : ''}${c['targetNickname'] ?? 'مستخدم'}',
                                  style: const TextStyle(
                                      color: Colors.white,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 16)),
                              const SizedBox(height: 3),
                              Text('${c['lastMessage'] ?? ''}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                      color: unread
                                          ? Colors.white
                                          : Colors.white54,
                                      fontWeight: unread
                                          ? FontWeight.bold
                                          : FontWeight.normal)),
                            ],
                          ),
                        ),
                        Column(children: [
                          Text(timeAgo(c['lastMessageAt'] ?? c['timestamp']),
                              style: const TextStyle(
                                  color: Colors.white54, fontSize: 12)),
                          if (unread)
                            Container(
                              margin: const EdgeInsets.only(top: 6),
                              width: 10,
                              height: 10,
                              decoration: const BoxDecoration(
                                  color: kPink, shape: BoxShape.circle),
                            ),
                        ]),
                      ]),
                    ),
                  ),
                );
              },
            ),
    );
  }
}

class ConversationScreen extends StatefulWidget {
  const ConversationScreen({
    super.key,
    required this.api,
    required this.profile,
    required this.targetUid,
    required this.targetName,
    this.targetAvatar,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final String targetUid;
  final String targetName;
  final String? targetAvatar;

  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen> {
  List<Map<String, dynamic>> _messages = [];
  final _input = TextEditingController();
  final _scroll = ScrollController();
  Timer? _timer;
  bool _sending = false;

  String get _chatId => NxlApi.chatIdFor(widget.api.uid!, widget.targetUid);

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 4), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  bool _markedRead = false;

  Future<void> _load() async {
    if (!_markedRead) {
      _markedRead = true;
      widget.api.patch('users/${widget.api.uid}/chats/${widget.targetUid}',
          {'lastMessageRead': true}).catchError((_) {});
    }
    final msgs = await widget.api.messages(_chatId);
    if (!mounted) return;
    final changed = msgs.length != _messages.length;
    setState(() => _messages = msgs);
    if (changed) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) {
          _scroll.jumpTo(_scroll.position.maxScrollExtent);
        }
      });
    }
  }

  void _messageMenu(Map<String, dynamic> m, bool mine) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF1B1226),
      builder: (ctx) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(
            leading: const Icon(Icons.copy, color: Colors.white),
            title: const Text('نسخ الرسالة',
                style: TextStyle(color: Colors.white)),
            onTap: () {
              Navigator.pop(ctx);
              _copy(context, '${m['text'] ?? ''}', 'اتنسخت الرسالة 📋');
            },
          ),
          if (mine)
            ListTile(
              leading:
                  const Icon(Icons.delete_outline, color: Colors.redAccent),
              title: const Text('حذف الرسالة',
                  style: TextStyle(color: Colors.redAccent)),
              onTap: () async {
                Navigator.pop(ctx);
                try {
                  await widget.api.delete('private_chats/$_chatId/${m['id']}');
                  await _load();
                } catch (_) {
                  _snack(context, 'معرفناش نحذف — اتأكد من النت');
                }
              },
            ),
        ]),
      ),
    );
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    _input.clear();
    try {
      await widget.api.sendMessage(
          widget.targetUid, widget.targetName, widget.profile, text);
      await _load();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(const SnackBar(content: Text('الإرسال محتاج نت')));
        _input.text = text;
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: NxlBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 12, 4),
                child: Glass(
                  radius: 24,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  child: Row(children: [
                    IconButton(
                      icon:
                          const Icon(Icons.arrow_forward, color: Colors.white),
                      onPressed: () => Navigator.pop(context),
                    ),
                    Avatar(
                        url: widget.targetAvatar,
                        name: widget.targetName,
                        size: 42),
                    const SizedBox(width: 10),
                    Text(widget.targetName,
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 17)),
                  ]),
                ),
              ),
              Expanded(
                child: ListView.builder(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                  itemCount: _messages.length,
                  itemBuilder: (ctx, i) {
                    final m = _messages[i];
                    final mine = m['senderId'] == widget.api.uid;
                    final text = m['text'] as String? ?? '';
                    return Align(
                      alignment: mine
                          ? AlignmentDirectional.centerStart
                          : AlignmentDirectional.centerEnd,
                      child: GestureDetector(
                        onLongPress: () => _messageMenu(m, mine),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          constraints: BoxConstraints(
                              maxWidth:
                                  MediaQuery.of(context).size.width * 0.75),
                          padding: const EdgeInsets.symmetric(
                              horizontal: 14, vertical: 10),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(20),
                            gradient: mine
                                ? const LinearGradient(colors: [kPink, kOrange])
                                : null,
                            color: mine
                                ? null
                                : Colors.white.withValues(alpha: 0.12),
                            border: mine
                                ? null
                                : Border.all(
                                    color:
                                        Colors.white.withValues(alpha: 0.18)),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if ((m['imageUrl'] as String? ?? '')
                                  .startsWith('http')) ...[
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(14),
                                  child: CachedNetworkImage(
                                      imageUrl: m['imageUrl'] as String,
                                      fit: BoxFit.cover),
                                ),
                                const SizedBox(height: 6),
                              ],
                              Text(
                                  text.isNotEmpty
                                      ? text
                                      : (m['audioUrl'] != null
                                          ? '🎙️ رسالة صوتية'
                                          : ((m['imageUrl'] as String? ?? '')
                                                  .startsWith('http')
                                              ? ''
                                              : '📷 صورة')),
                                  style: const TextStyle(
                                      color: Colors.white, height: 1.4)),
                              const SizedBox(height: 3),
                              Text(timeAgo(m['timestamp']),
                                  style: const TextStyle(
                                      color: Colors.white60, fontSize: 11)),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                child: Glass(
                  radius: 999,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  child: Row(children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        style: const TextStyle(color: Colors.white),
                        decoration: const InputDecoration(
                          hintText: 'اكتب رسالة...',
                          hintStyle: TextStyle(color: Colors.white54),
                          border: InputBorder.none,
                          contentPadding: EdgeInsets.symmetric(horizontal: 14),
                        ),
                        onSubmitted: (_) => _send(),
                      ),
                    ),
                    IconButton(
                      onPressed: _sending ? null : _send,
                      icon: const Icon(Icons.send, color: kPink),
                    ),
                  ]),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Profile
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({
    super.key,
    required this.api,
    required this.profile,
    required this.online,
    required this.onSignOut,
    this.onOpenTools,
    this.onOpenActivity,
    this.onOpenSettings,
    this.onOpenWallet,
    this.onProfileChanged,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  final VoidCallback onSignOut;
  final VoidCallback? onOpenTools;
  final VoidCallback? onOpenActivity;
  final VoidCallback? onOpenSettings;
  final VoidCallback? onOpenWallet;
  final VoidCallback? onProfileChanged;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _claiming = false;

  Future<void> _claimMystery() async {
    setState(() => _claiming = true);
    try {
      final won = await widget.api.claimDailyMysteryBox();
      _snack(
          context,
          won == null
              ? 'فتحت صندوق النهاردة — ارجع بكرة 🎁'
              : 'مبروك! كسبت +$won عملة 🎁');
      if (won != null) widget.onProfileChanged?.call();
    } catch (_) {
      _snack(context, 'معرفناش نفتح الصندوق — اتأكد من النت');
    } finally {
      if (mounted) setState(() => _claiming = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.profile;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
      children: [
        OfflineBanner(online: widget.online),
        const Padding(
          padding: EdgeInsets.symmetric(vertical: 12),
          child: Text('ملفي',
              style: TextStyle(
                  color: Colors.white,
                  fontSize: 30,
                  fontWeight: FontWeight.w900)),
        ),
        Glass(
          radius: 32,
          padding: const EdgeInsets.all(24),
          child: Column(children: [
            Avatar(
                url: p['avatarUrl'] as String?,
                name: '${p['nickname'] ?? ''}',
                size: 96),
            const SizedBox(height: 14),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              Text('${p['nickname'] ?? 'مستخدم'}',
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 22,
                      fontWeight: FontWeight.bold)),
              if (p['isVerified'] == true)
                const Padding(
                  padding: EdgeInsetsDirectional.only(start: 6),
                  child: Icon(Icons.verified, color: kPink, size: 20),
                ),
            ]),
            Text('@${p['username'] ?? ''}',
                style: const TextStyle(color: Colors.white54)),
            if ((p['bio'] as String? ?? '').isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(p['bio'] as String,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70, height: 1.4)),
            ],
            if ((p['statusMood'] as String? ?? '').isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(p['statusMood'] as String,
                  style: const TextStyle(color: Colors.white70)),
            ],
            const SizedBox(height: 20),
            Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
              _stat('🪙', '${(p['points'] as num?)?.toInt() ?? 0}', 'عملة'),
              _stat('🔥', '${(p['streakCount'] as num?)?.toInt() ?? 0}',
                  'سلسلة أيام'),
              _stat(widget.online ? '🟢' : '⚪',
                  widget.online ? 'متصل' : 'أوفلاين', 'الحالة'),
            ]),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                style: FilledButton.styleFrom(backgroundColor: kPink),
                onPressed: _claiming ? null : _claimMystery,
                icon: const Text('🎁'),
                label: Text(_claiming
                    ? 'جاري الفتح…'
                    : 'صندوق الحظ اليومي — اكسب لحد +50 عملة'),
              ),
            ),
          ]),
        ),
        const SizedBox(height: 16),
        Glass(
          radius: 24,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          child: Column(children: [
            _tile(Icons.grid_view_rounded, 'الأدوات والمزيد',
                'محفظة، ألعاب، حب، ذكاء اصطناعي وكل حاجة', widget.onOpenTools),
            _tile(Icons.notifications_none_rounded, 'النشاط والإشعارات',
                'لايكات، متابعات وهدايا', widget.onOpenActivity),
            _tile(Icons.account_balance_wallet_outlined, 'المحفظة',
                'عملاتك ومهامك ومستواك', widget.onOpenWallet),
            _tile(Icons.settings_outlined, 'الإعدادات', 'عدّل حسابك وخصوصيتك',
                widget.onOpenSettings),
          ]),
        ),
        const SizedBox(height: 16),
        Glass(
          radius: 24,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          child: ListTile(
            leading: const Icon(Icons.logout, color: Colors.redAccent),
            title: const Text('تسجيل الخروج',
                style: TextStyle(color: Colors.white)),
            onTap: widget.onSignOut,
          ),
        ),
      ],
    );
  }

  Widget _tile(IconData icon, String title, String sub, VoidCallback? tap) {
    return ListTile(
      leading: Icon(icon, color: kPink),
      title: Text(title,
          style: const TextStyle(
              color: Colors.white, fontWeight: FontWeight.bold)),
      subtitle: Text(sub, style: const TextStyle(color: Colors.white54)),
      trailing: const Icon(Icons.chevron_left, color: Colors.white38),
      onTap: tap,
    );
  }

  Widget _stat(String icon, String value, String label) {
    return Column(children: [
      Text(icon, style: const TextStyle(fontSize: 22)),
      const SizedBox(height: 4),
      Text(value,
          style: const TextStyle(
              color: Colors.white, fontWeight: FontWeight.bold, fontSize: 17)),
      Text(label, style: const TextStyle(color: Colors.white54, fontSize: 12)),
    ]);
  }
}
