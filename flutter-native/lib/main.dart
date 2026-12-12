import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'create.dart';
import 'glass.dart';
import 'screens.dart';
import 'social.dart';
import 'tools.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
  ));
  final prefs = await SharedPreferences.getInstance();
  final api = NxlApi(prefs)..restoreSession();
  runApp(NxlApp(api: api));
}

class NxlApp extends StatelessWidget {
  const NxlApp({super.key, required this.api});
  final NxlApi api;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NXL',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true).copyWith(
        scaffoldBackgroundColor: const Color(0xFF0B0B14),
        colorScheme: const ColorScheme.dark(primary: kPink, secondary: kOrange),
      ),
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: child ?? const SizedBox.shrink(),
      ),
      home: RootShell(api: api),
    );
  }
}

class RootShell extends StatefulWidget {
  const RootShell({super.key, required this.api});
  final NxlApi api;

  @override
  State<RootShell> createState() => _RootShellState();
}

class _RootShellState extends State<RootShell> {
  bool _booting = true;
  bool _online = true;
  int _tab = 0;
  Map<String, dynamic> _profile = {};
  StreamSubscription<List<ConnectivityResult>>? _connSub;

  @override
  void initState() {
    super.initState();
    _boot();
    _connSub = Connectivity().onConnectivityChanged.listen((results) {
      final online = results.any((r) => r != ConnectivityResult.none);
      if (mounted) setState(() => _online = online);
    });
  }

  @override
  void dispose() {
    _connSub?.cancel();
    super.dispose();
  }

  Future<void> _boot() async {
    final results = await Connectivity().checkConnectivity();
    _online = results.any((r) => r != ConnectivityResult.none);
    if (widget.api.signedIn) {
      // Offline-first: cached profile shows instantly; refresh in background.
      final cached = await widget.api.myProfile();
      if (cached != null) _profile = cached;
      unawaited(widget.api.refreshSession().then((_) async {
        final fresh = await widget.api.myProfile();
        if (mounted && fresh != null) setState(() => _profile = fresh);
      }));
    }
    if (mounted) setState(() => _booting = false);
  }

  Future<void> _afterSignIn() async {
    setState(() => _booting = true);
    final profile = await widget.api.myProfile();
    unawaited(widget.api.setPresence(true));
    if (mounted) {
      setState(() {
        _profile = profile ?? {};
        _booting = false;
        _tab = 0;
      });
    }
  }

  Future<void> _refreshProfile() async {
    final fresh = await widget.api.myProfile();
    if (mounted && fresh != null) setState(() => _profile = fresh);
  }

  Future<void> _signOut() async {
    await widget.api.signOut();
    if (!mounted) return;
    Navigator.of(context).popUntil((r) => r.isFirst);
    setState(() {
      _profile = {};
      _tab = 0;
    });
  }

  void _openProfile(String uid) {
    if (uid.isEmpty) return;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => UserProfileScreen(
            api: widget.api, uid: uid, profile: _profile, online: _online),
      ),
    );
  }

  /// Push a full screen over the shell; refresh profile when it closes
  /// (settings/wallet may have changed nickname/points).
  Future<void> _push(Widget screen) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => screen));
    if (widget.api.signedIn) await _refreshProfile();
  }

  Widget _wrapped(String title, Widget child) => Scaffold(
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
                      icon:
                          const Icon(Icons.arrow_forward, color: Colors.white),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Text(title,
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 19,
                          fontWeight: FontWeight.bold)),
                ]),
              ),
              Expanded(child: child),
            ]),
          ),
        ),
      );

  void _openTools() => _push(_wrapped(
        'الأدوات والمزيد',
        ToolsHubScreen(
          api: widget.api,
          profile: _profile,
          online: _online,
          onSignOut: _signOut,
          wrap: _wrapped,
        ),
      ));

  void _openActivity() => _push(
      ActivityScreen(api: widget.api, profile: _profile, online: _online));

  void _openSettings() => _push(_wrapped(
      'الإعدادات',
      SettingsScreen(
          api: widget.api,
          profile: _profile,
          online: _online,
          onSignOut: _signOut)));

  void _openWallet() => _push(_wrapped('المحفظة',
      WalletScreen(api: widget.api, profile: _profile, online: _online)));

  @override
  Widget build(BuildContext context) {
    if (_booting) {
      return const Scaffold(
        body: NxlBackground(
          child: Center(
            child: Text('NXL',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 54,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 2)),
          ),
        ),
      );
    }
    if (!widget.api.signedIn) {
      return LoginScreen(api: widget.api, onSignedIn: _afterSignIn);
    }

    final pages = [
      HomeScreen(
        api: widget.api,
        profile: _profile,
        online: _online,
        onOpenProfile: _openProfile,
        onOpenActivity: _openActivity,
        onOpenTools: _openTools,
        header: Column(children: [
          StoriesBar(api: widget.api, profile: _profile, online: _online),
          const SizedBox(height: 12),
          DailyQuestionCard(api: widget.api, profile: _profile),
        ]),
      ),
      GlobalChatScreen(api: widget.api, profile: _profile, online: _online),
      ExploreScreen(api: widget.api, profile: _profile, online: _online),
      ReelsScreen(
          api: widget.api,
          online: _online,
          profile: _profile,
          active: _tab == 3),
      ChatsScreen(api: widget.api, profile: _profile, online: _online),
      ProfileScreen(
        api: widget.api,
        profile: _profile,
        online: _online,
        onSignOut: _signOut,
        onOpenTools: _openTools,
        onOpenActivity: _openActivity,
        onOpenSettings: _openSettings,
        onOpenWallet: _openWallet,
        onProfileChanged: _refreshProfile,
      ),
    ];

    return Scaffold(
      body: NxlBackground(
        child: SafeArea(
          bottom: false,
          child: IndexedStack(index: _tab, children: pages),
        ),
      ),
      extendBody: true,
      bottomNavigationBar: _GlassNavBar(
        index: _tab,
        onChanged: (i) => setState(() => _tab = i),
      ),
    );
  }
}

/// Floating liquid-glass bottom bar, WhatsApp/Instagram style.
class _GlassNavBar extends StatelessWidget {
  const _GlassNavBar({required this.index, required this.onChanged});
  final int index;
  final ValueChanged<int> onChanged;

  static const _items = [
    (Icons.home_rounded, 'الرئيسية'),
    (Icons.public_rounded, 'عام'),
    (Icons.explore_rounded, 'استكشف'),
    (Icons.play_circle_fill_rounded, 'ريلز'),
    (Icons.chat_bubble_rounded, 'شاتاتي'),
    (Icons.person_rounded, 'ملفي'),
  ];

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(10, 0, 10, 14),
        child: Glass(
          radius: 999,
          blur: 24,
          opacity: 0.14,
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              for (var i = 0; i < _items.length; i++)
                _item(i, _items[i].$1, _items[i].$2),
            ],
          ),
        ),
      ),
    );
  }

  Widget _item(int i, IconData icon, String label) {
    final selected = i == index;
    return InkWell(
      onTap: () => onChanged(i),
      borderRadius: BorderRadius.circular(999),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOutCubic,
        padding:
            EdgeInsets.symmetric(horizontal: selected ? 14 : 10, vertical: 9),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          gradient:
              selected ? const LinearGradient(colors: [kPink, kOrange]) : null,
          boxShadow: selected
              ? [
                  BoxShadow(
                      color: kPink.withValues(alpha: 0.5),
                      blurRadius: 18,
                      offset: const Offset(0, 6))
                ]
              : null,
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(icon, color: selected ? Colors.white : Colors.white70, size: 24),
          if (selected) ...[
            const SizedBox(width: 7),
            Text(label,
                style: const TextStyle(
                    color: Colors.white, fontWeight: FontWeight.bold)),
          ],
        ]),
      ),
    );
  }
}

/// Tools/more hub: every previously-unwired screen, reachable from
/// Home (grid icon) and Profile.
class ToolsHubScreen extends StatelessWidget {
  const ToolsHubScreen({
    super.key,
    required this.api,
    required this.profile,
    required this.online,
    required this.onSignOut,
    required this.wrap,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  final VoidCallback onSignOut;
  final Widget Function(String title, Widget child) wrap;

  @override
  Widget build(BuildContext context) {
    void open(String title, Widget screen) {
      Navigator.push(
          context, MaterialPageRoute(builder: (_) => wrap(title, screen)));
    }

    final tiles = <(IconData, String, String, VoidCallback)>[
      (
        Icons.account_balance_wallet_outlined,
        'المحفظة 🪙',
        'عملات، مهام يومية، مستوى ولوحة صدارة',
        () => open('المحفظة',
            WalletScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.sports_esports_outlined,
        'الألعاب 🎮',
        'XO، ذاكرة، ثعبان ورد فعل',
        () => open(
            'الألعاب', GamesScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.favorite_border_rounded,
        'الحب والزواج ❤️',
        'توافق وعقود زواج',
        () => open(
            'الحب', LoveScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.smart_toy_outlined,
        'مساعد NXL 🤖',
        'اسأل الذكاء الاصطناعي',
        () => open('مساعد NXL',
            AiChatScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.mark_email_unread_outlined,
        'صندوق الصراحة 🎭',
        'رسائل مجهولة وردود',
        () => open('الصراحة',
            ConfessionsScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.how_to_vote_outlined,
        'المواجهات ⚔️',
        'استطلاعات مواجهة وتصويت',
        () => open('المواجهات',
            BattlesScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.hourglass_bottom_rounded,
        'كبسولة الزمن ⏳',
        'رسائل تفتح في المستقبل',
        () => open('كبسولة الزمن',
            CapsulesScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.self_improvement_rounded,
        'العادات والتركيز 🌱',
        'تتبع عادات ومؤقت تركيز',
        () => open('العادات والتركيز',
            HabitsFocusScreen(api: api, profile: profile, online: online)),
      ),
      (
        Icons.notifications_none_rounded,
        'النشاط 🔔',
        'لايكات، متابعات وهدايا',
        () => Navigator.push(
            context,
            MaterialPageRoute(
                builder: (_) => ActivityScreen(
                    api: api, profile: profile, online: online))),
      ),
      (
        Icons.video_call_outlined,
        'رفع ريل 🎬',
        'انشر ريل جديد',
        () => ReelUploadSheet.show(context, api: api, profile: profile),
      ),
      (
        Icons.settings_outlined,
        'الإعدادات ⚙️',
        'حسابك، المحظورين، التوثيق وحذف الحساب',
        () => open(
            'الإعدادات',
            SettingsScreen(
                api: api,
                profile: profile,
                online: online,
                onSignOut: onSignOut)),
      ),
    ];

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 40),
      children: [
        OfflineBanner(online: online),
        for (final (icon, title, sub, tap) in tiles)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Glass(
              radius: 24,
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: ListTile(
                leading: Icon(icon, color: kPink, size: 28),
                title: Text(title,
                    style: const TextStyle(
                        color: Colors.white, fontWeight: FontWeight.bold)),
                subtitle:
                    Text(sub, style: const TextStyle(color: Colors.white54)),
                trailing: const Icon(Icons.chevron_left, color: Colors.white38),
                onTap: tap,
              ),
            ),
          ),
      ],
    );
  }
}
