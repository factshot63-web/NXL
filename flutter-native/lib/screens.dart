import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import 'api.dart';
import 'glass.dart';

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
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.api.signIn(_email.text, _password.text);
      widget.onSignedIn();
    } catch (e) {
      setState(() => _error = _friendly('$e'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _friendly(String e) {
    if (e.contains('INVALID_LOGIN_CREDENTIALS') ||
        e.contains('INVALID_PASSWORD') ||
        e.contains('EMAIL_NOT_FOUND')) {
      return 'الإيميل أو كلمة السر غلط';
    }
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
                      shaderCallback: (r) => const LinearGradient(
                              colors: [kPink, kOrange])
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
                    _field(_email, 'البريد الإلكتروني', Icons.mail_outline,
                        keyboard: TextInputType.emailAddress),
                    const SizedBox(height: 14),
                    _field(_password, 'كلمة السر', Icons.lock_outline,
                        obscure: true),
                    if (_error != null) ...[
                      const SizedBox(height: 14),
                      Text(_error!,
                          style: const TextStyle(color: Colors.redAccent)),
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
                                  : const Text('دخول',
                                      style: TextStyle(
                                          color: Colors.white,
                                          fontSize: 18,
                                          fontWeight: FontWeight.bold)),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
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
  const HomeScreen(
      {super.key, required this.api, required this.profile, required this.online});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<Map<String, dynamic>> _posts = [];
  bool _loading = true;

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
                      itemCount: _posts.length + 1,
                      itemBuilder: (ctx, i) {
                        if (i == 0) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              OfflineBanner(online: widget.online),
                              const Padding(
                                padding: EdgeInsets.symmetric(vertical: 12),
                                child: Text('الرئيسية',
                                    style: TextStyle(
                                        color: Colors.white,
                                        fontSize: 30,
                                        fontWeight: FontWeight.w900)),
                              ),
                            ],
                          );
                        }
                        return _PostCard(
                            api: widget.api, post: _posts[i - 1]);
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
  const _PostCard({required this.api, required this.post});
  final NxlApi api;
  final Map<String, dynamic> post;

  @override
  State<_PostCard> createState() => _PostCardState();
}

class _PostCardState extends State<_PostCard> {
  late bool _liked;
  late int _likes;

  @override
  void initState() {
    super.initState();
    final likes = widget.post['likes'];
    _liked = likes is Map && likes.containsKey(widget.api.uid);
    _likes = mapCount(likes);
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
                Avatar(
                    url: p['avatarUrl'] as String?,
                    name: '${p['nickname'] ?? ''}'),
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
                            child: Icon(Icons.verified,
                                color: kPink, size: 16),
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
            if (image != null && image.startsWith('http')) ...[
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: CachedNetworkImage(imageUrl: image, fit: BoxFit.cover),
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
                const SizedBox(width: 22),
                _action(Icons.chat_bubble_outline,
                    '${mapCount(p['comments'])}', Colors.white70, null),
              ],
            ),
          ],
        ),
      ),
    );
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
  const ReelsScreen({super.key, required this.api, required this.online});
  final NxlApi api;
  final bool online;

  @override
  State<ReelsScreen> createState() => _ReelsScreenState();
}

class _ReelsScreenState extends State<ReelsScreen> {
  List<Map<String, dynamic>> _reels = [];
  bool _loading = true;
  int _current = 0;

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
    if (_reels.isEmpty) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          OfflineBanner(online: widget.online),
          const SizedBox(height: 16),
          const Text('مفيش ريلزات لسه',
              style: TextStyle(color: Colors.white70, fontSize: 17)),
        ]),
      );
    }
    return PageView.builder(
      scrollDirection: Axis.vertical,
      itemCount: _reels.length,
      onPageChanged: (i) => setState(() => _current = i),
      itemBuilder: (ctx, i) => _ReelPage(
        api: widget.api,
        reel: _reels[i],
        active: i == _current,
      ),
    );
  }
}

class _ReelPage extends StatefulWidget {
  const _ReelPage({required this.api, required this.reel, required this.active});
  final NxlApi api;
  final Map<String, dynamic> reel;
  final bool active;

  @override
  State<_ReelPage> createState() => _ReelPageState();
}

class _ReelPageState extends State<_ReelPage> {
  VideoPlayerController? _controller;
  bool _muted = false;
  late bool _liked;
  late int _likes;

  @override
  void initState() {
    super.initState();
    final likes = widget.reel['likes'];
    _liked = likes is Map && likes.containsKey(widget.api.uid);
    _likes = mapCount(likes);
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
              _sideButton(
                  _liked ? Icons.favorite : Icons.favorite_border,
                  '$_likes',
                  _liked ? kPink : Colors.white,
                  _toggleLike),
              const SizedBox(height: 18),
              _sideButton(Icons.chat_bubble_outline,
                  '${mapCount(r['comments'])}', Colors.white, null),
              const SizedBox(height: 18),
              _sideButton(_muted ? Icons.volume_off : Icons.volume_up, '',
                  Colors.white, () {
                setState(() => _muted = !_muted);
                c?.setVolume(_muted ? 0 : 1);
              }),
            ],
          ),
        ),
      ],
    );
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
        _chats = chats.where((c) => c['archived'] != true).toList();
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
              itemCount: _chats.length + 1,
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
                      if (_chats.isEmpty)
                        const Padding(
                          padding: EdgeInsets.only(top: 120),
                          child: Center(
                              child: Text('مفيش محادثات لسه',
                                  style: TextStyle(color: Colors.white70))),
                        ),
                    ],
                  );
                }
                final c = _chats[i - 1];
                final unread = c['lastMessageRead'] == false &&
                    c['lastSenderUid'] != widget.api.uid;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Glass(
                    radius: 24,
                    padding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 12),
                    child: InkWell(
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ConversationScreen(
                            api: widget.api,
                            profile: widget.profile,
                            targetUid: c['targetUid'] as String? ??
                                c['id'] as String,
                            targetName:
                                '${c['targetNickname'] ?? 'مستخدم'}',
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
                              Text('${c['targetNickname'] ?? 'مستخدم'}',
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
                          Text(
                              timeAgo(
                                  c['lastMessageAt'] ?? c['timestamp']),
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

  String get _chatId =>
      NxlApi.chatIdFor(widget.api.uid!, widget.targetUid);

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

  Future<void> _load() async {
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
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('الإرسال محتاج نت')));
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
                      icon: const Icon(Icons.arrow_forward,
                          color: Colors.white),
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
                              ? const LinearGradient(
                                  colors: [kPink, kOrange])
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
                            Text(
                                text.isNotEmpty
                                    ? text
                                    : (m['audioUrl'] != null
                                        ? '🎙️ رسالة صوتية'
                                        : '📷 صورة'),
                                style: const TextStyle(
                                    color: Colors.white, height: 1.4)),
                            const SizedBox(height: 3),
                            Text(timeAgo(m['timestamp']),
                                style: const TextStyle(
                                    color: Colors.white60, fontSize: 11)),
                          ],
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
                          contentPadding:
                              EdgeInsets.symmetric(horizontal: 14),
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
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({
    super.key,
    required this.api,
    required this.profile,
    required this.online,
    required this.onSignOut,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    final p = profile;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
      children: [
        OfflineBanner(online: online),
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
            if ((p['statusMood'] as String? ?? '').isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(p['statusMood'] as String,
                  style: const TextStyle(color: Colors.white70)),
            ],
            const SizedBox(height: 20),
            Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
              _stat('🪙', '${(p['points'] as num?)?.toInt() ?? 0}', 'عملة'),
              _stat(online ? '🟢' : '⚪', online ? 'متصل' : 'أوفلاين', 'الحالة'),
            ]),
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
            onTap: onSignOut,
          ),
        ),
      ],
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
