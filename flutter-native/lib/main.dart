import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'glass.dart';
import 'screens.dart';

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
    if (mounted) {
      setState(() {
        _profile = profile ?? {};
        _booting = false;
        _tab = 0;
      });
    }
  }

  Future<void> _signOut() async {
    await widget.api.signOut();
    if (mounted) setState(() => _profile = {});
  }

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
      HomeScreen(api: widget.api, profile: _profile, online: _online),
      ReelsScreen(api: widget.api, online: _online),
      ChatsScreen(api: widget.api, profile: _profile, online: _online),
      ProfileScreen(
          api: widget.api,
          profile: _profile,
          online: _online,
          onSignOut: _signOut),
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
    (Icons.play_circle_fill_rounded, 'ريلز'),
    (Icons.chat_bubble_rounded, 'شاتاتي'),
    (Icons.person_rounded, 'ملفي'),
  ];

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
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
        padding: EdgeInsets.symmetric(
            horizontal: selected ? 18 : 14, vertical: 9),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          gradient: selected
              ? const LinearGradient(colors: [kPink, kOrange])
              : null,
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
          Icon(icon,
              color: selected ? Colors.white : Colors.white70, size: 24),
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
