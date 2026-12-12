import 'dart:async';
import 'dart:convert';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';

import 'api.dart';
import 'glass.dart';
import 'screens.dart';

/// الوحدة الاجتماعية لـ NXL الأصلي: ستوري، استكشاف، بروفايل مستخدم،
/// شات عام، ونشاط/إشعارات. كلها تقرأ وتكتب نفس مسارات وحقول الويب
/// (Nxl.html) عبر [NxlApi]، وتعمل من الكاش عند غياب النت.
///
/// الدمج: الشاشات الكاملة (Explore/UserProfile/GlobalChat/Activity/
/// StoryViewer) عبارة عن Scaffold مستقل بخلفية NxlBackground، فيمكن
/// دفعها بـ Navigator أو وضعها كتبويب. [StoriesBar] ودجت صغيرة تُوضع
/// أعلى الرئيسية مثلاً.

/// فتح بروفايل مستخدم — إن لم يُمرَّر، تُدفع [UserProfileScreen] داخلياً.
typedef SocialProfileCallback = void Function(BuildContext context, String uid);

/// بدء شات خاص — إن لم يُمرَّر، تُدفع ConversationScreen من screens.dart.
typedef SocialChatCallback = void Function(
    BuildContext context, String uid, String name, String? avatarUrl);

// ------------------------------------------------------------ helpers

Map<String, dynamic> _asMap(dynamic v) =>
    v is Map ? v.cast<String, dynamic>() : <String, dynamic>{};

String _s(dynamic v) => v == null ? '' : '$v';

int _ts(dynamic v) => v is num ? v.toInt() : 0;

/// يحوّل عقدة RTDB (Map من pushId -> Map) إلى قائمة فيها 'id'،
/// مرتبة من الأحدث. أي شكل غير متوقع يرجع قائمة فارغة بدل كراش.
List<Map<String, dynamic>> _listFrom(dynamic data,
    {String timeKey = 'timestamp'}) {
  if (data is! Map) return [];
  final list = data.entries
      .where((e) => e.value is Map)
      .map((e) => {'id': '${e.key}', ..._asMap(e.value)})
      .toList();
  list.sort((a, b) => _ts(b[timeKey]).compareTo(_ts(a[timeKey])));
  return list;
}

void _snack(BuildContext context, String msg) {
  if (!context.mounted) return;
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
}

void _openProfile(BuildContext context, NxlApi api, String uid,
    {Map<String, dynamic>? profile,
    SocialProfileCallback? onOpenProfile,
    SocialChatCallback? onStartChat}) {
  if (uid.isEmpty) return;
  if (onOpenProfile != null) {
    onOpenProfile(context, uid);
    return;
  }
  Navigator.push(
    context,
    MaterialPageRoute(
      builder: (_) => UserProfileScreen(
          api: api, uid: uid, profile: profile, onStartChat: onStartChat),
    ),
  );
}

Widget _rtl(Widget child) =>
    Directionality(textDirection: TextDirection.rtl, child: child);

Widget _header(String title, {Widget? trailing}) {
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 12),
    child: Row(children: [
      Expanded(
        child: Text(title,
            style: const TextStyle(
                color: Colors.white,
                fontSize: 30,
                fontWeight: FontWeight.w900)),
      ),
      if (trailing != null) trailing,
    ]),
  );
}

Widget _emptyState(String text, {IconData icon = Icons.inbox_outlined}) {
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
    child: Column(mainAxisSize: MainAxisSize.min, children: [
      Icon(icon, color: Colors.white38, size: 44),
      const SizedBox(height: 12),
      Text(text,
          textAlign: TextAlign.center,
          style: const TextStyle(color: Colors.white70, fontSize: 15)),
    ]),
  );
}

Widget _gradientButton(String label, VoidCallback? onTap,
    {IconData? icon, bool busy = false}) {
  return DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(16),
      gradient: const LinearGradient(colors: [kPink, kOrange]),
      boxShadow: [
        BoxShadow(
            color: kPink.withValues(alpha: 0.4),
            blurRadius: 18,
            offset: const Offset(0, 6)),
      ],
    ),
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: busy ? null : onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            if (busy)
              const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                      color: Colors.white, strokeWidth: 2.5))
            else if (icon != null)
              Icon(icon, color: Colors.white, size: 19),
            if (icon != null || busy) const SizedBox(width: 8),
            Text(label,
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold)),
          ]),
        ),
      ),
    ),
  );
}

Widget _glassButton(String label, VoidCallback? onTap, {IconData? icon}) {
  return Glass(
    radius: 16,
    padding: EdgeInsets.zero,
    child: InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[
            Icon(icon, color: Colors.white, size: 19),
            const SizedBox(width: 8),
          ],
          Text(label,
              style: const TextStyle(
                  color: Colors.white, fontWeight: FontWeight.bold)),
        ]),
      ),
    ),
  );
}

/// صورة من رابط http أو base64 (data URI) كما يخزّنها الويب،
/// وبديل متدرج عند غيابها/فسادها بدل كراش.
class _NetOrDataImage extends StatelessWidget {
  const _NetOrDataImage({required this.url});
  final String url;
  static const BoxFit fit = BoxFit.cover;

  @override
  Widget build(BuildContext context) {
    if (url.startsWith('http')) {
      return CachedNetworkImage(
        imageUrl: url,
        fit: fit,
        errorWidget: (_, __, ___) => const _ImageFallback(),
        placeholder: (_, __) => const _ImageFallback(spinner: true),
      );
    }
    if (url.startsWith('data:')) {
      try {
        final bytes = base64Decode(url.substring(url.indexOf(',') + 1));
        return Image.memory(bytes,
            fit: fit, errorBuilder: (_, __, ___) => const _ImageFallback());
      } catch (_) {
        return const _ImageFallback();
      }
    }
    return const _ImageFallback();
  }
}

class _ImageFallback extends StatelessWidget {
  const _ImageFallback({this.spinner = false});
  final bool spinner;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [Color(0xFF3A1030), Color(0xFF1A0D08)],
        ),
      ),
      child: Center(
        child: spinner
            ? const CircularProgressIndicator(color: kPink)
            : const Icon(Icons.image_not_supported_outlined,
                color: Colors.white38, size: 40),
      ),
    );
  }
}

// ------------------------------------------------------------ Stories

class _StoryGroup {
  _StoryGroup(this.uid, this.stories);
  final String uid;

  /// مرتبة من الأقدم للأحدث داخل المجموعة.
  final List<Map<String, dynamic>> stories;

  Map<String, dynamic> get latest => stories.last;
  bool seenBy(String? me) =>
      me != null && stories.every((st) => _asMap(st['views']).containsKey(me));
}

/// شريط الستوري: قراءة `stories` (آخر 25، صلاحية 24 ساعة مثل الويب)،
/// تجميع حسب المستخدم، «قصتك» أولاً مع زر نشر ستوري نصية.
/// ملحوظة: الويب يعرض ستوري جهات اتصال الشات فقط؛ هنا تُعرض كل
/// الستوري المتاحة لأن الوحدة لا تملك قائمة جهات الاتصال.
class StoriesBar extends StatefulWidget {
  const StoriesBar({
    super.key,
    required this.api,
    this.profile,
    this.online = true,
    this.onOpenProfile,
  });

  final NxlApi api;

  /// بروفايلي إن كان متاحاً عند الأب؛ وإلا يُجلب بـ myProfile().
  final Map<String, dynamic>? profile;
  final bool online;
  final SocialProfileCallback? onOpenProfile;

  @override
  State<StoriesBar> createState() => _StoriesBarState();
}

class _StoriesBarState extends State<StoriesBar> {
  List<_StoryGroup> _groups = [];
  Map<String, dynamic> _me = {};
  bool _loading = true;
  bool _offline = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      _me = widget.profile ?? await widget.api.myProfile() ?? {};
      final data = await widget.api.getCached('stories',
          query: {'orderBy': r'"$key"', 'limitToLast': '25'});
      final cutoff =
          DateTime.now().millisecondsSinceEpoch - 24 * 60 * 60 * 1000;
      final fresh = _listFrom(data)
          .where((st) =>
              _ts(st['timestamp']) >= cutoff && _s(st['userId']).isNotEmpty)
          .toList();
      final byUser = <String, List<Map<String, dynamic>>>{};
      for (final st in fresh) {
        byUser.putIfAbsent(_s(st['userId']), () => []).add(st);
      }
      final groups = byUser.entries.map((e) {
        final list = e.value
          ..sort((a, b) => _ts(a['timestamp']).compareTo(_ts(b['timestamp'])));
        return _StoryGroup(e.key, list);
      }).toList()
        ..sort((a, b) =>
            _ts(b.latest['timestamp']).compareTo(_ts(a.latest['timestamp'])));
      // قصتي أولاً مثل الويب.
      final myIdx = groups.indexWhere((g) => g.uid == widget.api.uid);
      if (myIdx > 0) groups.insert(0, groups.removeAt(myIdx));
      if (mounted) {
        setState(() {
          _groups = groups;
          _offline = !widget.online || !widget.api.lastFetchOk;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _offline = true;
        });
      }
    }
  }

  _StoryGroup? get _myGroup {
    for (final g in _groups) {
      if (g.uid == widget.api.uid) return g;
    }
    return null;
  }

  Future<void> _openGroup(_StoryGroup group) async {
    // تسطيح كل المجموعات بترتيب الشريط، والبدء من أول ستوري غير مشاهدة.
    final flat = [for (final g in _groups) ...g.stories];
    var start = flat.indexOf(group.stories.first);
    final me = widget.api.uid;
    for (var i = 0; i < group.stories.length; i++) {
      if (!_asMap(group.stories[i]['views']).containsKey(me)) {
        start += i;
        break;
      }
    }
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => StoryViewer(
            api: widget.api, stories: flat, initialIndex: start, profile: _me),
      ),
    );
    if (mounted) _load();
  }

  Future<void> _publishTextStory() async {
    final controller = TextEditingController();
    final text = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => _rtl(Padding(
        padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom,
            left: 16,
            right: 16,
            top: 16),
        child: Glass(
          radius: 28,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text('ستوري نصية ✨',
                  style: TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.bold)),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: controller,
              autofocus: true,
              maxLines: 4,
              maxLength: 280,
              style: const TextStyle(color: Colors.white, fontSize: 17),
              decoration: const InputDecoration(
                hintText: 'اكتب اللي في بالك... هتختفي بعد 24 ساعة',
                hintStyle: TextStyle(color: Colors.white54),
                border: InputBorder.none,
                counterStyle: TextStyle(color: Colors.white38),
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: _gradientButton('نشر الستوري',
                  () => Navigator.pop(ctx, controller.text.trim()),
                  icon: Icons.send),
            ),
          ]),
        ),
      )),
    );
    if (text == null || text.isEmpty || !mounted) return;
    try {
      // نفس حقول publishPhotoStory في الويب، بصورة فارغة ونص في caption.
      await widget.api.push('stories', {
        'userId': widget.api.uid,
        'nickname': _me['nickname'] ?? 'مستخدم',
        'username': _me['username'] ?? '',
        'avatarUrl': _me['avatarUrl'] ?? '',
        'imageUrl': '',
        'caption': text,
        'music': null,
        'views': <String, dynamic>{},
        'reactions': <String, dynamic>{},
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      });
      if (mounted) {
        _snack(context, '✅ اتنشرت الستوري لمدة 24 ساعة');
        _load();
      }
    } catch (_) {
      if (mounted) _snack(context, 'النشر محتاج نت، حاول تاني');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const SizedBox(
        height: 104,
        child: Center(child: CircularProgressIndicator(color: kPink)),
      );
    }
    final others = _groups.where((g) => g.uid != widget.api.uid).toList();
    return SizedBox(
      height: 108,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        children: [
          _myCard(),
          for (final g in others) _groupCard(g),
          if (others.isEmpty)
            Padding(
              padding: const EdgeInsetsDirectional.only(start: 14, top: 26),
              child: Text(
                _offline
                    ? 'مفيش ستوري محفوظة\nمن غير نت دلوقتي'
                    : 'مفيش ستوري من حد لسه\nانشر أول واحدة ✨',
                style: const TextStyle(color: Colors.white54, fontSize: 13),
              ),
            ),
        ],
      ),
    );
  }

  Widget _myCard() {
    final mine = _myGroup;
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 14),
      child: InkWell(
        onTap: () => mine != null ? _openGroup(mine) : _publishTextStory(),
        borderRadius: BorderRadius.circular(20),
        child: SizedBox(
          width: 76,
          child: Column(children: [
            Stack(children: [
              _ring(
                seen: mine?.seenBy(widget.api.uid) ?? true,
                hasStory: mine != null,
                child: Avatar(
                    url: _s(_me['avatarUrl']).isEmpty
                        ? null
                        : _s(_me['avatarUrl']),
                    name: _s(_me['nickname']),
                    size: 64),
              ),
              PositionedDirectional(
                bottom: 0,
                end: 0,
                child: InkWell(
                  onTap: _publishTextStory,
                  child: Container(
                    width: 24,
                    height: 24,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: const Color(0xFF0095F6),
                      border:
                          Border.all(color: const Color(0xFF0B0B14), width: 2),
                    ),
                    child: const Icon(Icons.add, color: Colors.white, size: 16),
                  ),
                ),
              ),
            ]),
            const SizedBox(height: 6),
            const Text('قصتك',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(color: Colors.white70, fontSize: 12)),
          ]),
        ),
      ),
    );
  }

  Widget _groupCard(_StoryGroup g) {
    final st = g.latest;
    final name =
        _s(st['username']).isNotEmpty ? _s(st['username']) : _s(st['nickname']);
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 14),
      child: InkWell(
        onTap: () => _openGroup(g),
        onLongPress: () => _openProfile(context, widget.api, g.uid,
            profile: _me, onOpenProfile: widget.onOpenProfile),
        borderRadius: BorderRadius.circular(20),
        child: SizedBox(
          width: 76,
          child: Column(children: [
            _ring(
              seen: g.seenBy(widget.api.uid),
              hasStory: true,
              child: Avatar(
                  url: _s(st['avatarUrl']).isEmpty ? null : _s(st['avatarUrl']),
                  name: _s(st['nickname']),
                  size: 64),
            ),
            const SizedBox(height: 6),
            Text(name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w600)),
          ]),
        ),
      ),
    );
  }

  Widget _ring(
      {required bool seen, required bool hasStory, required Widget child}) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: hasStory && !seen
            ? const LinearGradient(colors: [kPink, kOrange])
            : null,
        color: hasStory && !seen
            ? null
            : Colors.white.withValues(alpha: seen ? 0.22 : 0.12),
      ),
      child: child,
    );
  }
}

/// عارض ستوري بملء الشاشة: تقدم تلقائي، تنقّل بالسحب/اللمس، لايك
/// `stories/{id}/likes/{uid}`، وتسجيل مشاهدة `stories/{id}/views/{uid}`
/// بنفس صيغة الويب {uid, nickname, username, ts}. صاحب الستوري يرى
/// عدّاد المشاهدات/اللايكات وقائمتهما.
class StoryViewer extends StatefulWidget {
  const StoryViewer({
    super.key,
    required this.api,
    required this.stories,
    this.initialIndex = 0,
    this.profile,
  });

  final NxlApi api;

  /// قصص مرتبة كما ستُعرض؛ كل عنصر Map فيه 'id' وحقول الستوري.
  final List<Map<String, dynamic>> stories;
  final int initialIndex;
  final Map<String, dynamic>? profile;

  @override
  State<StoryViewer> createState() => _StoryViewerState();
}

class _StoryViewerState extends State<StoryViewer> {
  late final List<Map<String, dynamic>> _stories;
  late final PageController _page;
  late int _index;
  Map<String, dynamic> _me = {};
  Timer? _timer;
  double _progress = 0;
  bool _paused = false;
  final _viewRecorded = <String>{};

  static const _duration = Duration(seconds: 6);

  @override
  void initState() {
    super.initState();
    // نسخ محلي حتى لا نعدّل بيانات الشريط الأب عند اللايك/المشاهدة.
    _stories = widget.stories.map((st) {
      final copy = Map<String, dynamic>.from(st);
      copy['views'] = Map<String, dynamic>.from(_asMap(st['views']));
      copy['likes'] = Map<String, dynamic>.from(_asMap(st['likes']));
      return copy;
    }).toList();
    _index = _stories.isEmpty
        ? 0
        : widget.initialIndex.clamp(0, _stories.length - 1);
    _page = PageController(initialPage: _index);
    _me = widget.profile ?? {};
    if (widget.profile == null) {
      widget.api.myProfile().then((p) {
        if (mounted && p != null) setState(() => _me = p);
      }).catchError((_) {});
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _recordView();
      _startTimer();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _page.dispose();
    super.dispose();
  }

  Map<String, dynamic>? get _current =>
      _stories.isEmpty ? null : _stories[_index];

  void _startTimer() {
    _timer?.cancel();
    _progress = 0;
    _timer = Timer.periodic(const Duration(milliseconds: 100), (_) {
      if (!mounted || _paused) return;
      setState(() => _progress += 100 / _duration.inMilliseconds);
      if (_progress >= 1) _next();
    });
  }

  void _goTo(int i) {
    if (i < 0 || i >= _stories.length) {
      if (i >= _stories.length && mounted) Navigator.pop(context);
      return;
    }
    _page.animateToPage(i,
        duration: const Duration(milliseconds: 280), curve: Curves.easeOut);
  }

  void _next() => _goTo(_index + 1);
  void _prev() => _goTo(_index - 1);

  Future<void> _recordView() async {
    final st = _current;
    final me = widget.api.uid;
    if (st == null || me == null) return;
    final id = _s(st['id']);
    if (id.isEmpty || st['userId'] == me) return;
    if (_asMap(st['views']).containsKey(me) || _viewRecorded.contains(id)) {
      return;
    }
    _viewRecorded.add(id);
    final view = {
      'uid': me,
      'nickname': _me['nickname'] ?? 'مستخدم',
      'username': _me['username'] ?? '',
      'ts': DateTime.now().millisecondsSinceEpoch,
    };
    _asMap(st['views'])[me] = view;
    try {
      await widget.api.put('stories/$id/views/$me', view);
    } catch (_) {
      // أوفلاين: المشاهدة المحلية تكفي، ولا نعطّل العرض.
    }
  }

  Future<void> _toggleLike() async {
    final st = _current;
    final me = widget.api.uid;
    if (st == null || me == null) return;
    final id = _s(st['id']);
    if (id.isEmpty) return;
    final likes = _asMap(st['likes']);
    final liked = likes.containsKey(me);
    setState(() {
      if (liked) {
        likes.remove(me);
      } else {
        likes[me] = {
          'uid': me,
          'nickname': _me['nickname'] ?? 'مستخدم',
          'username': _me['username'] ?? '',
          'ts': DateTime.now().millisecondsSinceEpoch,
        };
      }
      st['likes'] = likes;
    });
    try {
      if (liked) {
        await widget.api.delete('stories/$id/likes/$me');
      } else {
        await widget.api.put('stories/$id/likes/$me', likes[me] as Object);
        // تنبيه صاحب الستوري مثل الويب.
        final owner = _s(st['userId']);
        if (owner.isNotEmpty && owner != me) {
          await widget.api.push('activities/$owner', {
            'actorUid': me,
            'actorName': _me['nickname'] ?? 'مستخدم NXL',
            'actorUsername': _me['username'] ?? '',
            'actorAvatar': _me['avatarUrl'] ?? '',
            'actionType': 'عمل لاف ❤️ على الاستوري بتاعتك',
            'detail': _s(st['caption']).isEmpty
                ? 'استوري 24 ساعة'
                : _s(st['caption']),
            'revealed': true,
            'forceVisible': true,
            'timestamp': DateTime.now().millisecondsSinceEpoch,
          }).catchError((_) => null);
        }
      }
    } catch (_) {
      if (mounted) _snack(context, 'اللايك محتاج نت');
    }
  }

  void _showViewers() {
    final st = _current;
    if (st == null) return;
    _paused = true;
    final likes = _asMap(st['likes']).values.map(_asMap).toList();
    final views = _asMap(st['views']).values.map(_asMap).toList();
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => _rtl(Padding(
        padding: const EdgeInsets.all(16),
        child: Glass(
          radius: 28,
          child: ConstrainedBox(
            constraints:
                BoxConstraints(maxHeight: MediaQuery.of(ctx).size.height * 0.6),
            child: ListView(shrinkWrap: true, children: [
              Text('❤️ اللي عملوا لاف (${likes.length})',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.bold)),
              if (likes.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text('مفيش لاف لسه',
                      style: TextStyle(color: Colors.white54)),
                ),
              for (final l in likes) _personRow(l),
              const SizedBox(height: 14),
              Text('👁️ المشاهدات (${views.length})',
                  style: const TextStyle(
                      color: Colors.white, fontWeight: FontWeight.bold)),
              if (views.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 8),
                  child: Text('لم يشاهد أحد الاستوري بعد',
                      style: TextStyle(color: Colors.white54)),
                ),
              for (final v in views) _personRow(v),
            ]),
          ),
        ),
      )),
    ).whenComplete(() {
      if (mounted) setState(() => _paused = false);
    });
  }

  Widget _personRow(Map<String, dynamic> p) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(children: [
        Expanded(
          child: Text(
              '${_s(p['nickname']).isEmpty ? 'مستخدم' : _s(p['nickname'])} (@${_s(p['username'])})',
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white)),
        ),
        Text(timeAgo(p['ts']),
            style: const TextStyle(color: Colors.white54, fontSize: 12)),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final st = _current;
    return _rtl(Scaffold(
      backgroundColor: Colors.black,
      body: st == null
          ? NxlBackground(
              child: SafeArea(
                child: Column(children: [
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: IconButton(
                      icon: const Icon(Icons.close, color: Colors.white),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ),
                  const Expanded(
                      child: Center(
                          child: Text('مفيش ستوري للعرض',
                              style: TextStyle(color: Colors.white70)))),
                ]),
              ),
            )
          : Stack(fit: StackFit.expand, children: [
              PageView.builder(
                controller: _page,
                itemCount: _stories.length,
                onPageChanged: (i) {
                  setState(() => _index = i);
                  _recordView();
                  _startTimer();
                },
                itemBuilder: (_, i) => _storyPage(_stories[i]),
              ),
              // مناطق لمس للتنقل (يمين = السابق، شمال = التالي في RTL)
              // والضغط المطول للإيقاف المؤقت.
              Positioned.fill(
                child: Row(children: [
                  Expanded(
                    child: GestureDetector(
                      behavior: HitTestBehavior.translucent,
                      onTap: _prev,
                      onLongPressStart: (_) => setState(() => _paused = true),
                      onLongPressEnd: (_) => setState(() => _paused = false),
                    ),
                  ),
                  const Spacer(),
                  Expanded(
                    child: GestureDetector(
                      behavior: HitTestBehavior.translucent,
                      onTap: _next,
                      onLongPressStart: (_) => setState(() => _paused = true),
                      onLongPressEnd: (_) => setState(() => _paused = false),
                    ),
                  ),
                ]),
              ),
              SafeArea(
                child: Column(children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
                    child: Row(children: [
                      for (var i = 0; i < _stories.length; i++) ...[
                        if (i > 0) const SizedBox(width: 4),
                        Expanded(
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(99),
                            child: LinearProgressIndicator(
                              value: i < _index
                                  ? 1
                                  : i == _index
                                      ? _progress.clamp(0, 1)
                                      : 0,
                              minHeight: 3,
                              backgroundColor:
                                  Colors.white.withValues(alpha: 0.3),
                              valueColor: const AlwaysStoppedAnimation(kPink),
                            ),
                          ),
                        ),
                      ],
                    ]),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
                    child: Row(children: [
                      Avatar(
                          url: _s(st['avatarUrl']).isEmpty
                              ? null
                              : _s(st['avatarUrl']),
                          name: _s(st['nickname']),
                          size: 42),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                                _s(st['nickname']).isEmpty
                                    ? 'مستخدم'
                                    : _s(st['nickname']),
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.bold)),
                            Text(timeAgo(st['timestamp']),
                                style: const TextStyle(
                                    color: Colors.white70, fontSize: 12)),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, color: Colors.white),
                        onPressed: () => Navigator.pop(context),
                      ),
                    ]),
                  ),
                  const Spacer(),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
                    child: Row(children: [
                      if (st['userId'] == widget.api.uid)
                        _glassButton(
                          '👁️ ${mapCount(st['views'])} • ❤️ ${mapCount(st['likes'])}',
                          _showViewers,
                        )
                      else
                        Glass(
                          radius: 999,
                          padding: const EdgeInsets.all(12),
                          child: InkWell(
                            onTap: _toggleLike,
                            child: Icon(
                              _asMap(st['likes']).containsKey(widget.api.uid)
                                  ? Icons.favorite
                                  : Icons.favorite_border,
                              color: _asMap(st['likes'])
                                      .containsKey(widget.api.uid)
                                  ? kPink
                                  : Colors.white,
                              size: 28,
                            ),
                          ),
                        ),
                      const SizedBox(width: 10),
                      Text('${mapCount(st['likes'])}',
                          style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold)),
                    ]),
                  ),
                ]),
              ),
            ]),
    ));
  }

  Widget _storyPage(Map<String, dynamic> st) {
    final image = _s(st['imageUrl']);
    final caption =
        _s(st['caption']).isNotEmpty ? _s(st['caption']) : _s(st['text']);
    if (image.isEmpty) {
      // ستوري نصية: خلفية متدرجة والنص كبير في المنتصف.
      return DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topRight,
            end: Alignment.bottomLeft,
            colors: [Color(0xFF2D0A2E), Color(0xFF160A1E), Color(0xFF2B1605)],
          ),
        ),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 36),
            child: Text(
              caption.isEmpty ? '✨' : caption,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  color: Colors.white,
                  fontSize: 30,
                  fontWeight: FontWeight.w800,
                  height: 1.5),
            ),
          ),
        ),
      );
    }
    return Stack(fit: StackFit.expand, children: [
      _NetOrDataImage(url: image),
      if (caption.isNotEmpty)
        PositionedDirectional(
          start: 20,
          end: 20,
          bottom: 96,
          child: Glass(
            radius: 20,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Text(caption,
                textAlign: TextAlign.center,
                style: const TextStyle(color: Colors.white, fontSize: 16)),
          ),
        ),
    ]);
  }
}

// ------------------------------------------------------------ Explore

/// استكشاف: بحث في `users` بالاسم/اليوزر + مقترحون (متصلون ثم الأعلى
/// عملات، مع استبعاد المحظورين مثل الويب) + فتح البروفايل.
class ExploreScreen extends StatefulWidget {
  const ExploreScreen({
    super.key,
    required this.api,
    this.profile,
    this.online = true,
    this.onOpenProfile,
    this.onStartChat,
  });

  final NxlApi api;
  final Map<String, dynamic>? profile;
  final bool online;
  final SocialProfileCallback? onOpenProfile;
  final SocialChatCallback? onStartChat;

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  List<Map<String, dynamic>> _users = [];
  Map<String, dynamic> _me = {};
  String _query = '';
  bool _loading = true;
  bool _offline = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      _me = widget.profile ?? await widget.api.myProfile() ?? {};
      // نفس حد الويب: آخر 100 مستخدم.
      final data = await widget.api.getCached('users',
          query: {'orderBy': r'"$key"', 'limitToLast': '100'});
      final users = <Map<String, dynamic>>[];
      if (data is Map) {
        for (final e in data.entries) {
          if (e.value is Map) {
            final u = {'uid': '${e.key}', ..._asMap(e.value)};
            if (_s(u['username']).isNotEmpty) users.add(u);
          }
        }
      }
      if (mounted) {
        setState(() {
          _users = users;
          _offline = !widget.online || !widget.api.lastFetchOk;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _offline = true;
        });
      }
    }
  }

  List<Map<String, dynamic>> get _suggested {
    final blocked = _asMap(_me['blockedUsers']);
    final list = _users
        .where(
            (u) => u['uid'] != widget.api.uid && !blocked.containsKey(u['uid']))
        .toList()
      ..sort((a, b) {
        final onlineCmp =
            (b['isOnline'] == true ? 1 : 0) - (a['isOnline'] == true ? 1 : 0);
        if (onlineCmp != 0) return onlineCmp;
        return _ts(b['points']).compareTo(_ts(a['points']));
      });
    return list.take(10).toList();
  }

  List<Map<String, dynamic>> get _results {
    final q = _query.trim().toLowerCase().replaceFirst(RegExp(r'^@'), '');
    if (q.isEmpty) return _suggested;
    return _users
        .where((u) =>
            u['uid'] != widget.api.uid &&
            (_s(u['username']).toLowerCase().contains(q) ||
                _s(u['nickname']).toLowerCase().contains(q)))
        .take(30)
        .toList();
  }

  void _open(Map<String, dynamic> u) => _openProfile(
        context,
        widget.api,
        _s(u['uid']),
        profile: _me,
        onOpenProfile: widget.onOpenProfile,
        onStartChat: widget.onStartChat,
      );

  @override
  Widget build(BuildContext context) {
    final searching = _query.trim().isNotEmpty;
    final results = _results;
    return _rtl(Scaffold(
      body: NxlBackground(
        child: SafeArea(
          bottom: false,
          child: RefreshIndicator(
            onRefresh: _load,
            color: kPink,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
              children: [
                OfflineBanner(online: !_offline),
                _header('استكشف 🧭'),
                Glass(
                  radius: 999,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  child: TextField(
                    style: const TextStyle(color: Colors.white),
                    onChanged: (v) => setState(() => _query = v),
                    decoration: const InputDecoration(
                      hintText: 'ابحث عن صديق بالاسم أو اليوزر...',
                      hintStyle: TextStyle(color: Colors.white54),
                      prefixIcon: Icon(Icons.search, color: Colors.white70),
                      border: InputBorder.none,
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                if (_loading)
                  const Padding(
                    padding: EdgeInsets.only(top: 80),
                    child:
                        Center(child: CircularProgressIndicator(color: kPink)),
                  )
                else if (results.isEmpty)
                  _emptyState(
                    searching
                        ? 'لا توجد نتائج مطابقة لـ «$_query»'
                        : _offline
                            ? 'مفيش مستخدمين محفوظين، ومن غير نت دلوقتي'
                            : 'مفيش مستخدمين لسه',
                    icon: Icons.person_search_outlined,
                  )
                else ...[
                  if (!searching) ...[
                    const Text('مقترحون لك ✨',
                        style: TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                            fontWeight: FontWeight.bold)),
                    const SizedBox(height: 12),
                    SizedBox(
                      height: 138,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: results.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 12),
                        itemBuilder: (_, i) => _suggestedCard(results[i]),
                      ),
                    ),
                    const SizedBox(height: 20),
                    const Text('كل الناس',
                        style: TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                            fontWeight: FontWeight.bold)),
                    const SizedBox(height: 12),
                  ],
                  for (final u in searching ? results : _allPeople())
                    _userRow(u),
                ],
              ],
            ),
          ),
        ),
      ),
    ));
  }

  List<Map<String, dynamic>> _allPeople() {
    final blocked = _asMap(_me['blockedUsers']);
    return _users
        .where(
            (u) => u['uid'] != widget.api.uid && !blocked.containsKey(u['uid']))
        .take(50)
        .toList();
  }

  Widget _suggestedCard(Map<String, dynamic> u) {
    return SizedBox(
      width: 104,
      child: Glass(
        radius: 24,
        padding: const EdgeInsets.all(12),
        child: InkWell(
          onTap: () => _open(u),
          child: Column(children: [
            Avatar(
                url: _s(u['avatarUrl']).isEmpty ? null : _s(u['avatarUrl']),
                name: _s(u['nickname']),
                size: 52),
            const SizedBox(height: 8),
            Text(_s(u['nickname']).isEmpty ? 'مستخدم' : _s(u['nickname']),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 13)),
            Text('@${_s(u['username'])}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: kOrange, fontSize: 11)),
          ]),
        ),
      ),
    );
  }

  Widget _userRow(Map<String, dynamic> u) {
    final onlineNow = u['showOnline'] != false && u['isOnline'] == true;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Glass(
        radius: 24,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: InkWell(
          onTap: () => _open(u),
          child: Row(children: [
            Stack(children: [
              Avatar(
                  url: _s(u['avatarUrl']).isEmpty ? null : _s(u['avatarUrl']),
                  name: _s(u['nickname']),
                  size: 52),
              if (onlineNow)
                PositionedDirectional(
                  bottom: 1,
                  end: 1,
                  child: Container(
                    width: 13,
                    height: 13,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: const Color(0xFF34D399),
                      border:
                          Border.all(color: const Color(0xFF0B0B14), width: 2),
                    ),
                  ),
                ),
            ]),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Flexible(
                      child: Text(
                          _s(u['nickname']).isEmpty
                              ? 'مستخدم'
                              : _s(u['nickname']),
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 16)),
                    ),
                    if (u['isVerified'] == true)
                      const Padding(
                        padding: EdgeInsetsDirectional.only(start: 4),
                        child: Icon(Icons.verified, color: kPink, size: 16),
                      ),
                  ]),
                  Text(
                    '@${_s(u['username'])}'
                    '${_s(u['statusMood']).isNotEmpty ? ' • ${_s(u['statusMood'])}' : ''}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Colors.white54, fontSize: 12),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_left, color: Colors.white38),
          ]),
        ),
      ),
    );
  }
}

// ------------------------------------------------------------ User profile

/// بروفايل مستخدم: بياناته، متابعة/إلغاء عبر `profile_follows` (نفس
/// كتابة الويب في الاتجاهين)، حظر/فك عبر `users/{me}/blockedUsers`،
/// منشوراته، وبدء شات (callback أو ConversationScreen داخلياً).
class UserProfileScreen extends StatefulWidget {
  const UserProfileScreen({
    super.key,
    required this.api,
    required this.uid,
    this.profile,
    this.online = true,
    this.onStartChat,
  });

  final NxlApi api;

  /// uid صاحب البروفايل.
  final String uid;

  /// بروفايلي إن كان متاحاً؛ وإلا يُجلب بـ myProfile().
  final Map<String, dynamic>? profile;
  final bool online;
  final SocialChatCallback? onStartChat;

  @override
  State<UserProfileScreen> createState() => _UserProfileScreenState();
}

class _UserProfileScreenState extends State<UserProfileScreen> {
  Map<String, dynamic>? _user;
  Map<String, dynamic> _me = {};
  List<Map<String, dynamic>> _posts = [];
  int _followers = 0;
  int _following = 0;
  bool _isFollowing = false;
  bool _isBlocked = false;
  bool _loading = true;
  bool _offline = false;
  bool _busy = false;

  bool get _isSelf => widget.uid == widget.api.uid;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      _me = widget.profile ?? await widget.api.myProfile() ?? {};
      final results = await Future.wait([
        widget.api.getCached('users/${widget.uid}'),
        widget.api.getCached('profile_follows/${widget.uid}'),
        // الويب يقرأ كل المنشورات؛ هنا آخر 100 لتخفيف الباقة.
        widget.api.getCached('posts',
            query: {'orderBy': r'"$key"', 'limitToLast': '100'}),
      ]);
      final user = results[0] is Map ? _asMap(results[0]) : null;
      final follows = _asMap(results[1]);
      final followers = _asMap(follows['followers']);
      if (mounted) {
        setState(() {
          _user = user;
          _followers = followers.length;
          _following = _asMap(follows['following']).length;
          _isFollowing = followers.containsKey(widget.api.uid);
          _isBlocked = _asMap(_me['blockedUsers']).containsKey(widget.uid);
          _posts = _listFrom(results[2])
              .where((p) => p['userId'] == widget.uid)
              .toList();
          _offline = !widget.online || !widget.api.lastFetchOk;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _offline = true;
        });
      }
    }
  }

  Future<void> _toggleFollow() async {
    final me = widget.api.uid;
    final u = _user;
    if (me == null || u == null || _busy) return;
    final target = !_isFollowing;
    setState(() {
      _isFollowing = target;
      _followers += target ? 1 : -1;
      _busy = true;
    });
    try {
      if (target) {
        final now = DateTime.now().millisecondsSinceEpoch;
        await Future.wait([
          widget.api.put('profile_follows/${widget.uid}/followers/$me', {
            'name': _me['nickname'] ?? 'مستخدم',
            'username': _me['username'] ?? '',
            'ts': now,
          }),
          widget.api.put('profile_follows/$me/following/${widget.uid}', {
            'name': u['nickname'] ?? 'مستخدم',
            'username': u['username'] ?? '',
            'ts': now,
          }),
        ]);
      } else {
        await Future.wait([
          widget.api.delete('profile_follows/${widget.uid}/followers/$me'),
          widget.api.delete('profile_follows/$me/following/${widget.uid}'),
        ]);
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _isFollowing = !target;
          _followers += target ? -1 : 1;
        });
        _snack(context, 'المتابعة محتاجة نت، حاول تاني');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _reportUser() async {
    const reasons = ['محتوى مسيء', 'تحرش أو إزعاج', 'حساب مزيف / سبام', 'أخرى'];
    final reason = await showDialog<String>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: SimpleDialog(
          backgroundColor: const Color(0xFF1B1226),
          title: const Text('إبلاغ عن المستخدم',
              style: TextStyle(color: Colors.white)),
          children: [
            for (final r in reasons)
              SimpleDialogOption(
                onPressed: () => Navigator.pop(ctx, r),
                child: Text(r, style: const TextStyle(color: Colors.white70)),
              ),
          ],
        ),
      ),
    );
    if (reason == null) return;
    try {
      await widget.api
          .report(targetUid: widget.uid, targetType: 'user', reason: reason);
      _snack(context, 'تم إرسال البلاغ، شكراً 🚩');
    } catch (_) {
      _snack(context, 'معرفناش نبعت البلاغ — اتأكد من النت');
    }
  }

  Future<void> _toggleBlock() async {
    final me = widget.api.uid;
    final u = _user;
    if (me == null || u == null || _busy) return;
    if (!_isBlocked) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => _rtl(AlertDialog(
          backgroundColor: const Color(0xFF1B1B2B),
          title: const Text('حظر المستخدم؟',
              style: TextStyle(color: Colors.white)),
          content: Text(
              'مش هتشوف منشورات ${_s(u['nickname'])} ولا هيظهر لك في المقترحين. تقدر تفك الحظر في أي وقت.',
              style: const TextStyle(color: Colors.white70)),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('إلغاء')),
            TextButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('حظر',
                    style: TextStyle(color: Colors.redAccent))),
          ],
        )),
      );
      if (ok != true || !mounted) return;
    }
    setState(() => _busy = true);
    try {
      if (_isBlocked) {
        await widget.api.delete('users/$me/blockedUsers/${widget.uid}');
        _asMap(_me['blockedUsers']).remove(widget.uid);
        if (mounted) {
          setState(() => _isBlocked = false);
          _snack(context, '✅ تم فك الحظر');
        }
      } else {
        // نفس كتابة الويب: blockedUsers/{uid} = الاسم.
        await widget.api.patch('users/$me/blockedUsers', {
          widget.uid: _s(u['nickname']).isEmpty ? 'مستخدم' : _s(u['nickname'])
        });
        if (_me['blockedUsers'] is! Map) _me['blockedUsers'] = {};
        _asMap(_me['blockedUsers'])[widget.uid] = _s(u['nickname']);
        if (mounted) {
          setState(() => _isBlocked = true);
          _snack(context, '🚫 تم حظر المستخدم');
        }
      }
    } catch (_) {
      if (mounted) _snack(context, 'العملية محتاجة نت، حاول تاني');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _startChat() {
    final u = _user;
    if (u == null) return;
    final name = _s(u['nickname']).isEmpty ? 'مستخدم' : _s(u['nickname']);
    final avatar = _s(u['avatarUrl']).isEmpty ? null : _s(u['avatarUrl']);
    if (widget.onStartChat != null) {
      widget.onStartChat!(context, widget.uid, name, avatar);
      return;
    }
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ConversationScreen(
          api: widget.api,
          profile: _me,
          targetUid: widget.uid,
          targetName: name,
          targetAvatar: avatar,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final u = _user;
    return _rtl(Scaffold(
      body: NxlBackground(
        child: SafeArea(
          bottom: false,
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 0),
              child: Row(children: [
                Glass(
                  radius: 999,
                  padding: const EdgeInsets.all(4),
                  child: IconButton(
                    icon: const Icon(Icons.arrow_forward, color: Colors.white),
                    onPressed: () => Navigator.pop(context),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    u == null ? 'البروفايل' : '@${_s(u['username'])}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 19,
                        fontWeight: FontWeight.bold),
                  ),
                ),
                if (!_isSelf && u != null)
                  IconButton(
                    icon:
                        const Icon(Icons.flag_outlined, color: Colors.white70),
                    tooltip: 'إبلاغ',
                    onPressed: _busy ? null : _reportUser,
                  ),
                if (!_isSelf && u != null)
                  IconButton(
                    icon: Icon(_isBlocked ? Icons.block : Icons.block_outlined,
                        color: _isBlocked ? Colors.redAccent : Colors.white70),
                    tooltip: _isBlocked ? 'فك الحظر' : 'حظر',
                    onPressed: _busy ? null : _toggleBlock,
                  ),
              ]),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: kPink))
                  : u == null
                      ? ListView(children: [
                          _emptyState(
                            _offline
                                ? 'البروفايل مش محفوظ، ومن غير نت دلوقتي'
                                : 'المستخدم ده مش موجود',
                            icon: Icons.person_off_outlined,
                          ),
                        ])
                      : RefreshIndicator(
                          onRefresh: _load,
                          color: kPink,
                          child: ListView(
                            padding: const EdgeInsets.fromLTRB(16, 12, 16, 120),
                            children: [
                              OfflineBanner(online: !_offline),
                              _profileCard(u),
                              const SizedBox(height: 20),
                              const Text('المنشورات',
                                  style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold)),
                              const SizedBox(height: 12),
                              if (_isBlocked)
                                _emptyState(
                                    'أنت حاظر المستخدم ده، منشوراته مخفية',
                                    icon: Icons.block)
                              else if (_posts.isEmpty)
                                _emptyState('مفيش منشورات لسه',
                                    icon: Icons.article_outlined)
                              else
                                for (final p in _posts) _postCard(p),
                            ],
                          ),
                        ),
            ),
          ]),
        ),
      ),
    ));
  }

  Widget _profileCard(Map<String, dynamic> u) {
    final onlineNow = u['showOnline'] != false && u['isOnline'] == true;
    return Glass(
      radius: 32,
      padding: const EdgeInsets.all(24),
      child: Column(children: [
        Stack(children: [
          Avatar(
              url: _s(u['avatarUrl']).isEmpty ? null : _s(u['avatarUrl']),
              name: _s(u['nickname']),
              size: 96),
          if (onlineNow)
            PositionedDirectional(
              bottom: 4,
              end: 4,
              child: Container(
                width: 18,
                height: 18,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0xFF34D399),
                  border: Border.all(color: const Color(0xFF0B0B14), width: 3),
                ),
              ),
            ),
        ]),
        const SizedBox(height: 14),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Flexible(
            child: Text(
                _s(u['nickname']).isEmpty ? 'مستخدم' : _s(u['nickname']),
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold)),
          ),
          if (u['isVerified'] == true)
            const Padding(
              padding: EdgeInsetsDirectional.only(start: 6),
              child: Icon(Icons.verified, color: kPink, size: 20),
            ),
        ]),
        Text('@${_s(u['username'])}',
            style: const TextStyle(color: Colors.white54)),
        if (_s(u['statusMood']).isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(_s(u['statusMood']),
              style: const TextStyle(color: Colors.white70)),
        ],
        if (_s(u['bio']).isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(_s(u['bio']),
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white, height: 1.5)),
        ],
        const SizedBox(height: 20),
        Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
          _stat('${_posts.length}', 'منشور'),
          _stat('$_followers', 'متابِع'),
          _stat('$_following', 'بيتابع'),
          _stat('🪙 ${_ts(u['points'])}', 'عملة'),
        ]),
        if (!_isSelf) ...[
          const SizedBox(height: 22),
          if (_isBlocked)
            _glassButton('✅ فك الحظر', _busy ? null : _toggleBlock)
          else
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              if (_isFollowing)
                _glassButton('تتابع ✓', _busy ? null : _toggleFollow)
              else
                _gradientButton('متابعة', _toggleFollow,
                    icon: Icons.person_add_alt_1, busy: _busy),
              const SizedBox(width: 12),
              _glassButton('دردشة 💬', _startChat),
            ]),
        ],
      ]),
    );
  }

  Widget _stat(String value, String label) {
    return Column(children: [
      Text(value,
          style: const TextStyle(
              color: Colors.white, fontWeight: FontWeight.bold, fontSize: 17)),
      const SizedBox(height: 2),
      Text(label, style: const TextStyle(color: Colors.white54, fontSize: 12)),
    ]);
  }

  Widget _postCard(Map<String, dynamic> p) {
    final image = _s(p['imageUrl']);
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Glass(
        radius: 26,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(timeAgo(p['timestamp']),
              style: const TextStyle(color: Colors.white54, fontSize: 12)),
          if (_s(p['text']).isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(_s(p['text']),
                style: const TextStyle(
                    color: Colors.white, fontSize: 16, height: 1.5)),
          ],
          if (image.isNotEmpty) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(20),
              child: AspectRatio(
                aspectRatio: 4 / 3,
                child: _NetOrDataImage(url: image),
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(children: [
            const Icon(Icons.favorite_border, color: Colors.white70, size: 20),
            const SizedBox(width: 6),
            Text('${mapCount(p['likes'])}',
                style: const TextStyle(color: Colors.white70)),
            const SizedBox(width: 20),
            const Icon(Icons.chat_bubble_outline,
                color: Colors.white70, size: 20),
            const SizedBox(width: 6),
            Text('${mapCount(p['comments'])}',
                style: const TextStyle(color: Colors.white70)),
          ]),
        ]),
      ),
    );
  }
}

// ------------------------------------------------------------ Global chat

/// غرف الشات العام بنفس معرفات الويب: general تُخزَّن في `global_chat`
/// والباقي في `global_rooms/{roomId}`، والرسائل تختفي بعد 24 ساعة.
const kGlobalRooms = <(String, String)>[
  ('general', '🌍 العام'),
  ('night', '🌙 سهر وفضفضة'),
  ('music', '🎧 مزيكا وأغاني'),
  ('gaming', '🎮 ألعاب وتحدي'),
  ('confess', '🔥 نقاشات جريئة'),
];

/// الشات العام: قراءة/إرسال نصي (polling كل 5 ثوانٍ مثل باقي الشاشات)،
/// رد على رسالة، مؤشر كتابة عبر `global_typing/{uid}`، وفتح بروفايل
/// المرسل بالضغط على صورته/اسمه.
class GlobalChatScreen extends StatefulWidget {
  const GlobalChatScreen({
    super.key,
    required this.api,
    this.profile,
    this.online = true,
    this.initialRoom = 'general',
    this.onOpenProfile,
    this.onStartChat,
  });

  final NxlApi api;
  final Map<String, dynamic>? profile;
  final bool online;

  /// أحد معرفات [kGlobalRooms].
  final String initialRoom;
  final SocialProfileCallback? onOpenProfile;
  final SocialChatCallback? onStartChat;

  @override
  State<GlobalChatScreen> createState() => _GlobalChatScreenState();
}

class _GlobalChatScreenState extends State<GlobalChatScreen> {
  late String _room;
  List<Map<String, dynamic>> _messages = [];
  List<String> _typingNames = [];
  Map<String, dynamic> _me = {};
  Map<String, dynamic>? _replyTo;
  bool _loading = true;
  bool _offline = false;
  bool _sending = false;
  Timer? _timer;
  Timer? _typingTimer;
  bool _typingSent = false;
  final _input = TextEditingController();
  final _scroll = ScrollController();

  String get _path =>
      _room == 'general' ? 'global_chat' : 'global_rooms/$_room';

  @override
  void initState() {
    super.initState();
    _room = kGlobalRooms.any((r) => r.$1 == widget.initialRoom)
        ? widget.initialRoom
        : 'general';
    _load(first: true);
    _timer = Timer.periodic(const Duration(seconds: 5), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _typingTimer?.cancel();
    _clearTyping();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool first = false}) async {
    try {
      if (_me.isEmpty) {
        _me = widget.profile ?? await widget.api.myProfile() ?? {};
      }
      final data = await widget.api
          .getCached(_path, query: {'orderBy': r'"$key"', 'limitToLast': '35'});
      final cutoff =
          DateTime.now().millisecondsSinceEpoch - 24 * 60 * 60 * 1000;
      final msgs = _listFrom(data)
          .where((m) => _ts(m['timestamp']) >= cutoff)
          .toList()
          .reversed
          .toList();
      // مؤشر الكتابة (عام لكل الغرف مثل الويب).
      var typing = <String>[];
      try {
        final t = await widget.api.getCached('global_typing');
        if (t is Map) {
          typing = t.entries
              .where((e) => '${e.key}' != widget.api.uid && e.value != null)
              .map((e) => '${e.value}')
              .take(2)
              .toList();
        }
      } catch (_) {}
      if (!mounted) return;
      final grew = msgs.length != _messages.length;
      final nearBottom = !_scroll.hasClients ||
          _scroll.position.pixels >= _scroll.position.maxScrollExtent - 160;
      setState(() {
        _messages = msgs;
        _typingNames = typing;
        _offline = !widget.online || !widget.api.lastFetchOk;
        _loading = false;
      });
      if (first || (grew && nearBottom)) _scrollToBottom();
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _offline = true;
        });
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.jumpTo(_scroll.position.maxScrollExtent);
      }
    });
  }

  void _switchRoom(String room) {
    if (room == _room) return;
    setState(() {
      _room = room;
      _messages = [];
      _replyTo = null;
      _loading = true;
    });
    _load(first: true);
  }

  void _onTyping(String value) {
    final me = widget.api.uid;
    if (me == null) return;
    if (value.trim().isNotEmpty && !_typingSent) {
      _typingSent = true;
      widget.api
          .put('global_typing/$me', _me['nickname'] ?? 'عضو')
          .catchError((_) {});
    }
    _typingTimer?.cancel();
    _typingTimer = Timer(const Duration(seconds: 2), _clearTyping);
  }

  void _clearTyping() {
    final me = widget.api.uid;
    if (me == null || !_typingSent) return;
    _typingSent = false;
    widget.api.delete('global_typing/$me').catchError((_) {});
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending || widget.api.uid == null) return;
    setState(() => _sending = true);
    _input.clear();
    _clearTyping();
    try {
      // نفس payload الويب في sendGlobalMessage.
      final payload = <String, dynamic>{
        'userId': widget.api.uid,
        'nickname': _me['nickname'] ?? 'مستخدم',
        'username': _me['username'] ?? '',
        'privateGender': _me['privateGender'] ?? '',
        'isVerified': _me['isVerified'] ?? false,
        'verifiedTitle': _me['verifiedTitle'] ?? 'NXL-V',
        'avatarUrl': _me['avatarUrl'] ?? '',
        'text': text,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
        if (_replyTo != null) 'replyTo': _replyTo,
      };
      await widget.api.push(_path, payload);
      if (mounted) setState(() => _replyTo = null);
      await _load();
      _scrollToBottom();
    } catch (_) {
      if (mounted) {
        _snack(context, 'الإرسال محتاج نت، حاول تاني');
        _input.text = text;
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return _rtl(Scaffold(
      body: NxlBackground(
        child: SafeArea(
          bottom: false,
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    OfflineBanner(online: !_offline),
                    _header('المجتمع العام 🌍'),
                    SizedBox(
                      height: 38,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: kGlobalRooms.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 8),
                        itemBuilder: (_, i) {
                          final (id, label) = kGlobalRooms[i];
                          final active = id == _room;
                          return InkWell(
                            onTap: () => _switchRoom(id),
                            borderRadius: BorderRadius.circular(999),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 8),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(999),
                                gradient: active
                                    ? const LinearGradient(
                                        colors: [kPink, kOrange])
                                    : null,
                                color: active
                                    ? null
                                    : Colors.white.withValues(alpha: 0.1),
                                border: Border.all(
                                    color:
                                        Colors.white.withValues(alpha: 0.22)),
                              ),
                              child: Text(label,
                                  style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 13,
                                      fontWeight: active
                                          ? FontWeight.w900
                                          : FontWeight.w600)),
                            ),
                          );
                        },
                      ),
                    ),
                  ]),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: kPink))
                  : _messages.isEmpty
                      ? ListView(children: [
                          _emptyState(
                            _offline
                                ? 'مفيش رسائل محفوظة، ومن غير نت دلوقتي'
                                : 'ابدأ أول رسالة في الغرفة دي 💬',
                            icon: Icons.forum_outlined,
                          ),
                        ])
                      : ListView.builder(
                          controller: _scroll,
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                          itemCount: _messages.length,
                          itemBuilder: (_, i) => _messageRow(_messages[i]),
                        ),
            ),
            if (_typingNames.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 4),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text('✍️ ${_typingNames.join(' و ')} يكتب الآن...',
                      style: const TextStyle(
                          color: Color(0xFFF9A8D4), fontSize: 12)),
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
              child: Glass(
                radius: 28,
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  if (_replyTo != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(10, 6, 4, 0),
                      child: Row(children: [
                        Expanded(
                          child: Text(
                            'رد على ${_s(_replyTo!['nickname'])}: ${_s(_replyTo!['text'])}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                                color: Colors.white70, fontSize: 12),
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close,
                              color: Colors.redAccent, size: 18),
                          onPressed: () => setState(() => _replyTo = null),
                        ),
                      ]),
                    ),
                  Row(children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        style: const TextStyle(color: Colors.white),
                        onChanged: _onTyping,
                        decoration: const InputDecoration(
                          hintText: 'اكتب رسالة للجميع...',
                          hintStyle: TextStyle(color: Colors.white54),
                          border: InputBorder.none,
                          contentPadding: EdgeInsets.symmetric(horizontal: 14),
                        ),
                        onSubmitted: (_) => _send(),
                      ),
                    ),
                    IconButton(
                      onPressed: _sending ? null : _send,
                      icon: _sending
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                  color: kPink, strokeWidth: 2.5))
                          : const Icon(Icons.send, color: kPink),
                    ),
                  ]),
                ]),
              ),
            ),
          ]),
        ),
      ),
    ));
  }

  Widget _messageRow(Map<String, dynamic> m) {
    final mine = m['userId'] == widget.api.uid;
    final reply = m['replyTo'] is Map ? _asMap(m['replyTo']) : null;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        mainAxisAlignment:
            mine ? MainAxisAlignment.start : MainAxisAlignment.end,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!mine) ...[
            InkWell(
              onTap: () => _openProfile(context, widget.api, _s(m['userId']),
                  profile: _me,
                  onOpenProfile: widget.onOpenProfile,
                  onStartChat: widget.onStartChat),
              child: Avatar(
                  url: _s(m['avatarUrl']).isEmpty ? null : _s(m['avatarUrl']),
                  name: _s(m['nickname']),
                  size: 38),
            ),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Container(
              constraints: BoxConstraints(
                  maxWidth: MediaQuery.of(context).size.width * 0.74),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(20),
                gradient: mine
                    ? const LinearGradient(colors: [kPink, kOrange])
                    : null,
                color: mine ? null : Colors.white.withValues(alpha: 0.12),
                border: mine
                    ? null
                    : Border.all(color: Colors.white.withValues(alpha: 0.18)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (!mine)
                    InkWell(
                      onTap: () => _openProfile(
                          context, widget.api, _s(m['userId']),
                          profile: _me,
                          onOpenProfile: widget.onOpenProfile,
                          onStartChat: widget.onStartChat),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Flexible(
                          child: Text(
                              _s(m['nickname']).isEmpty
                                  ? 'مستخدم'
                                  : _s(m['nickname']),
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  color: kOrange,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13)),
                        ),
                        if (m['isVerified'] == true)
                          const Padding(
                            padding: EdgeInsetsDirectional.only(start: 4),
                            child: Icon(Icons.verified, color: kPink, size: 14),
                          ),
                      ]),
                    ),
                  if (reply != null)
                    Container(
                      margin: const EdgeInsets.symmetric(vertical: 5),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.3),
                        borderRadius: BorderRadius.circular(12),
                        border: const BorderDirectional(
                            start: BorderSide(color: kOrange, width: 3)),
                      ),
                      child: Text(
                          '↩ ${_s(reply['nickname'])}: ${_s(reply['text'])}',
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              color: Colors.white70, fontSize: 12)),
                    ),
                  Text(_s(m['text']),
                      style: const TextStyle(color: Colors.white, height: 1.4)),
                  const SizedBox(height: 4),
                  Row(mainAxisSize: MainAxisSize.min, children: [
                    Text(timeAgo(m['timestamp']),
                        style: const TextStyle(
                            color: Colors.white60, fontSize: 11)),
                    const SizedBox(width: 12),
                    InkWell(
                      onTap: () => setState(() => _replyTo = {
                            'id': _s(m['id']),
                            'nickname': _s(m['nickname']).isEmpty
                                ? 'مستخدم'
                                : _s(m['nickname']),
                            'text': _s(m['text']).length > 35
                                ? _s(m['text']).substring(0, 35)
                                : _s(m['text']),
                          }),
                      child: const Text('رد',
                          style: TextStyle(
                              color: Colors.white70,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              decoration: TextDecoration.underline)),
                    ),
                  ]),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ------------------------------------------------------------ Activity

/// النشاط/الإشعارات من `activities/{uid}` (آخر 30 مثل الويب): عرض
/// الفاعل إن كان مكشوفاً (revealed) وإلا «شخص مجهول»، حذف عنصر أو
/// الكل، وفتح بروفايل الفاعل المكشوف. كشف الهوية بالعملات واستلام
/// هدايا العملات غير منفذين هنا (يحتاجان منطق المحفظة/الخصم).
class ActivityScreen extends StatefulWidget {
  const ActivityScreen({
    super.key,
    required this.api,
    this.profile,
    this.online = true,
    this.onOpenProfile,
    this.onStartChat,
  });

  final NxlApi api;
  final Map<String, dynamic>? profile;
  final bool online;
  final SocialProfileCallback? onOpenProfile;
  final SocialChatCallback? onStartChat;

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  List<Map<String, dynamic>> _items = [];
  Map<String, dynamic> _me = {};
  bool _loading = true;
  bool _offline = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(const Duration(seconds: 20), (_) => _load());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    final me = widget.api.uid;
    if (me == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      if (_me.isEmpty) {
        _me = widget.profile ?? await widget.api.myProfile() ?? {};
      }
      final data = await widget.api.getCached('activities/$me',
          query: {'orderBy': r'"$key"', 'limitToLast': '30'});
      if (mounted) {
        setState(() {
          _items = _listFrom(data);
          _offline = !widget.online || !widget.api.lastFetchOk;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loading = false;
          _offline = true;
        });
      }
    }
  }

  Future<void> _deleteOne(Map<String, dynamic> item) async {
    final me = widget.api.uid;
    final id = _s(item['id']);
    if (me == null || id.isEmpty) return;
    setState(() => _items.removeWhere((e) => e['id'] == id));
    try {
      await widget.api.delete('activities/$me/$id');
    } catch (_) {
      if (mounted) {
        _snack(context, 'الحذف محتاج نت');
        _load();
      }
    }
  }

  Future<void> _clearAll() async {
    final me = widget.api.uid;
    if (me == null || _items.isEmpty) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => _rtl(AlertDialog(
        backgroundColor: const Color(0xFF1B1B2B),
        title: const Text('تنظيف كل الإشعارات؟',
            style: TextStyle(color: Colors.white)),
        content: const Text('هيتمسح كل النشاط الحالي ومش هيترجع.',
            style: TextStyle(color: Colors.white70)),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('إلغاء')),
          TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('تنظيف الكل',
                  style: TextStyle(color: Colors.redAccent))),
        ],
      )),
    );
    if (ok != true || !mounted) return;
    try {
      await widget.api.delete('activities/$me');
      if (mounted) {
        setState(() => _items = []);
        _snack(context, '🧹 تم تنظيف كل الإشعارات');
      }
    } catch (_) {
      if (mounted) _snack(context, 'التنظيف محتاج نت');
    }
  }

  @override
  Widget build(BuildContext context) {
    return _rtl(Scaffold(
      body: NxlBackground(
        child: SafeArea(
          bottom: false,
          child: RefreshIndicator(
            onRefresh: _load,
            color: kPink,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
              children: [
                OfflineBanner(online: !_offline),
                _header(
                  'النشاط 🔔',
                  trailing: _items.isEmpty
                      ? null
                      : IconButton(
                          icon: const Icon(Icons.cleaning_services_outlined,
                              color: Colors.white70),
                          tooltip: 'تنظيف الكل',
                          onPressed: _clearAll,
                        ),
                ),
                if (_loading)
                  const Padding(
                    padding: EdgeInsets.only(top: 80),
                    child:
                        Center(child: CircularProgressIndicator(color: kPink)),
                  )
                else if (_items.isEmpty)
                  _emptyState(
                    _offline
                        ? 'مفيش إشعارات محفوظة، ومن غير نت دلوقتي'
                        : 'لا توجد طلبات أو تنبيهات حديثة',
                    icon: Icons.notifications_none_outlined,
                  )
                else
                  for (final item in _items) _activityRow(item),
              ],
            ),
          ),
        ),
      ),
    ));
  }

  Widget _activityRow(Map<String, dynamic> item) {
    final revealed = item['revealed'] == true;
    final actorUid = _s(item['actorUid']);
    final name = revealed
        ? '${_s(item['actorName']).isEmpty ? 'مستخدم' : _s(item['actorName'])}'
            '${_s(item['actorUsername']).isNotEmpty ? ' (@${_s(item['actorUsername'])})' : ''}'
        : '🕵️ شخص مجهول';
    final isGift = item['kind'] == 'coin_gift';
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Glass(
        radius: 24,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: InkWell(
          onTap: revealed && actorUid.isNotEmpty
              ? () => _openProfile(context, widget.api, actorUid,
                  profile: _me,
                  onOpenProfile: widget.onOpenProfile,
                  onStartChat: widget.onStartChat)
              : null,
          child: Row(children: [
            Avatar(
              url: revealed && _s(item['actorAvatar']).isNotEmpty
                  ? _s(item['actorAvatar'])
                  : null,
              name: revealed ? _s(item['actorName']) : '؟',
              size: 46,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Expanded(
                      child: Text(
                        '$name • ${_s(item['actionType']).isEmpty ? 'تنبيه' : _s(item['actionType'])}',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 14),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(timeAgo(item['timestamp']),
                        style: const TextStyle(
                            color: Colors.white54, fontSize: 11)),
                  ]),
                  if (_s(item['detail']).isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(_s(item['detail']),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.white60, fontSize: 13)),
                  ],
                  if (isGift) ...[
                    const SizedBox(height: 5),
                    Text(
                      item['claimed'] == true
                          ? '🪙 تم استلام الهدية ✓'
                          : '🪙 هدية عملات في انتظار الاستلام من الويب',
                      style: TextStyle(
                          color: item['claimed'] == true
                              ? const Color(0xFF34D399)
                              : const Color(0xFFFBBF24),
                          fontSize: 12,
                          fontWeight: FontWeight.bold),
                    ),
                  ],
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.close, color: Colors.white38, size: 19),
              tooltip: 'حذف',
              onPressed: () => _deleteOne(item),
            ),
          ]),
        ),
      ),
    );
  }
}
