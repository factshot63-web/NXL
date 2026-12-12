import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'glass.dart';

// ---------------------------------------------------------------------------
// NXL tools / games module. One file, no new packages. Every screen is RTL,
// liquid-glass, and safe on empty/offline/error data (cached fallbacks via
// NxlApi.getCached, try/catch around every network write).
// Signatures mirror screens.dart: ({required api, profile, online, ...}).
// ---------------------------------------------------------------------------

String _s(dynamic v) => v == null ? '' : '$v';
int _i(dynamic v) => v is num ? v.toInt() : int.tryParse(_s(v)) ?? 0;
bool _b(dynamic v) => v == true || v == 'true' || v == 1;

String _todayKey([DateTime? d]) {
  final t = d ?? DateTime.now();
  return '${t.year}-${t.month.toString().padLeft(2, '0')}-${t.day.toString().padLeft(2, '0')}';
}

List<Map<String, dynamic>> _mapList(dynamic data) {
  if (data is! Map) return [];
  final list = data.entries
      .where((e) => e.value is Map)
      .map((e) =>
          {'id': '${e.key}', ...(e.value as Map).cast<String, dynamic>()})
      .toList();
  list.sort((a, b) => _i(b['timestamp']).compareTo(_i(a['timestamp'])));
  return list;
}

void _snack(BuildContext context, String msg) {
  if (!context.mounted) return;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(msg, textDirection: TextDirection.rtl),
      behavior: SnackBarBehavior.floating,
      backgroundColor: const Color(0xFF241430),
    ));
}

const _white = TextStyle(color: Colors.white);
const _muted = TextStyle(color: Colors.white60, fontSize: 12.5, height: 1.5);

Widget _page(List<Widget> children) => Directionality(
      textDirection: TextDirection.rtl,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 130),
        children: children,
      ),
    );

Widget _title(String text, String sub) => Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(text,
            style: const TextStyle(
                color: Colors.white,
                fontSize: 29,
                fontWeight: FontWeight.w900)),
        const SizedBox(height: 2),
        Text(sub, style: _muted),
      ]),
    );

Widget _section(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(2, 18, 2, 9),
      child: Text(text,
          style: const TextStyle(
              color: Colors.white,
              fontSize: 16.5,
              fontWeight: FontWeight.w800)),
    );

Widget _empty(String text) => Glass(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Center(
            child: Text(text, style: _muted, textAlign: TextAlign.center)),
      ),
    );

InputDecoration _dec(String hint, [IconData? icon]) => InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: Colors.white38, fontSize: 13.5),
      prefixIcon:
          icon == null ? null : Icon(icon, color: Colors.white54, size: 20),
      filled: true,
      fillColor: Colors.black.withValues(alpha: 0.32),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
      border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(999),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.16))),
      enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(999),
          borderSide: BorderSide(color: Colors.white.withValues(alpha: 0.16))),
      focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(999),
          borderSide: const BorderSide(color: kPink, width: 1.4)),
    );

Widget _field(TextEditingController c, String hint,
        {IconData? icon, int maxLines = 1, TextInputType? keyboard}) =>
    TextField(
      controller: c,
      maxLines: maxLines,
      keyboardType: keyboard,
      style: const TextStyle(color: Colors.white, fontSize: 14.5),
      decoration: _dec(hint, icon),
    );

Widget _gradBtn(String label, VoidCallback? onTap, {IconData? icon}) =>
    DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        gradient: const LinearGradient(colors: [kPink, kOrange]),
        boxShadow: [
          BoxShadow(
              color: kPink.withValues(alpha: onTap == null ? 0.08 : 0.42),
              blurRadius: 18,
              offset: const Offset(0, 7))
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(999),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 13, horizontal: 18),
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              if (icon != null) ...[
                Icon(icon, color: Colors.white, size: 19),
                const SizedBox(width: 8),
              ],
              Text(label,
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800)),
            ]),
          ),
        ),
      ),
    );

Widget _ghostBtn(String label, VoidCallback? onTap) => OutlinedButton(
      onPressed: onTap,
      style: OutlinedButton.styleFrom(
        foregroundColor: Colors.white,
        side: BorderSide(color: Colors.white.withValues(alpha: 0.28)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 16),
      ),
      child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
    );

// ===========================================================================
// 1) Wallet: points/coins, ledger, daily quests, level/badges, leaderboard
// ===========================================================================

class WalletScreen extends StatefulWidget {
  const WalletScreen(
      {super.key,
      required this.api,
      this.profile = const {},
      this.online = true});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  Map<String, dynamic> _me = {};
  List<Map<String, dynamic>> _ledger = [];
  List<Map<String, dynamic>> _board = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _me = Map.of(widget.profile);
    _load();
  }

  Future<void> _load() async {
    final api = widget.api;
    try {
      final fresh = await api.myProfile();
      if (fresh != null && fresh.isNotEmpty) _me = fresh;
    } catch (_) {}
    if (api.uid != null) {
      try {
        final data = await api.getCached('coin_ledger/${api.uid}',
            query: {'orderBy': r'"$key"', 'limitToLast': '20'});
        _ledger = _mapList(data);
      } catch (_) {}
    }
    // Leaderboard from users, ordered by points (web: Top 10).
    try {
      dynamic data;
      try {
        data = await api
            .get('users', query: {'orderBy': '"points"', 'limitToLast': '50'});
      } catch (_) {
        data = await api.getCached('users');
      }
      _board = _mapList(data)
        ..sort((a, b) => _i(b['points']).compareTo(_i(a['points'])));
      _board = _board.take(10).toList();
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  // Same formula as web getLevelInfo(): a level every 50 coins.
  ({int level, String title, double progress, int remaining}) _level(
      int coins) {
    final level = coins ~/ 50 + 1;
    final title = level >= 20
        ? '👑 أسطورة NXL'
        : level >= 10
            ? '💎 نجم متألق'
            : level >= 5
                ? '🔥 متفاعل نشط'
                : level >= 2
                    ? '⚡ مستكشف NXL'
                    : '🌱 عضو جديد';
    return (
      level: level,
      title: title,
      progress: (coins % 50) / 50,
      remaining: 50 - (coins % 50)
    );
  }

  @override
  Widget build(BuildContext context) {
    final coins = max(0, _i(_me['points']));
    final lv = _level(coins);
    final streak = max(0, _i(_me['streakCount']));
    final questsRaw = _me['dailyQuests'];
    final quests = (questsRaw is Map && _s(questsRaw['date']) == _todayKey())
        ? questsRaw.cast<String, dynamic>()
        : <String, dynamic>{};
    final badges = <(String, bool, String)>[
      ('🌟 شرارة البداية', coins >= 25, '25+ عملة'),
      ('🔥 بطل الاستمرارية', streak >= 3, 'سلسلة 3 أيام'),
      ('🪙 جامع العملات', coins >= 250, '250+ عملة'),
      ('💎 الغني', coins >= 1000, '1000+ عملة'),
      ('✅ الموثّق', _b(_me['isVerified']), 'حساب موثق'),
      ('📒 النشيط', _ledger.length >= 10, '10 حركات محفظة'),
      ('👑 الأسطورة', lv.level >= 20, 'المستوى 20'),
    ];
    return _page([
      OfflineBanner(online: widget.online),
      _title('المحفظة 🪙', 'عملاتك ومستواك ومهامك اليومية'),
      Glass(
        radius: 30,
        padding: const EdgeInsets.all(20),
        child: Column(children: [
          Row(children: [
            Avatar(
                url: _s(_me['avatarUrl']), name: _s(_me['nickname']), size: 54),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        _s(_me['nickname']).isEmpty
                            ? 'مستخدم NXL'
                            : _s(_me['nickname']),
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 18,
                            fontWeight: FontWeight.w900)),
                    Text('${lv.title} • المستوى ${lv.level}',
                        style: const TextStyle(
                            color: Color(0xFFFFC46B), fontSize: 12.5)),
                  ]),
            ),
            Column(children: [
              Text('$coins',
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 30,
                      fontWeight: FontWeight.w900)),
              const Text('عملة', style: _muted),
            ]),
          ]),
          const SizedBox(height: 16),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: lv.progress.clamp(0.02, 1),
              minHeight: 9,
              backgroundColor: Colors.white.withValues(alpha: 0.12),
              valueColor: const AlwaysStoppedAnimation(kPink),
            ),
          ),
          const SizedBox(height: 7),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text('متبقي ${lv.remaining} عملة للمستوى التالي', style: _muted),
            if (streak > 0)
              Text('🔥 سلسلة $streak يوم',
                  style: const TextStyle(
                      color: Color(0xFFFFC46B), fontSize: 12.5)),
          ]),
        ]),
      ),
      _section('🎯 مهام اليوم'),
      Glass(
        child: Column(children: [
          _questRow(
              '✍️ أول منشور اليوم', '+10', _b(quests['postDone']) ? 1 : 0),
          const Divider(color: Colors.white12, height: 20),
          _questRow('💬 3 تفاعلات أو أصوات', '+8',
              (min(3, _i(quests['engageCount'])) / 3),
              detail: '${min(3, _i(quests['engageCount']))}/3'),
          const Divider(color: Colors.white12, height: 20),
          _questRow('🤫 مشاركة رابط الصراحة', '+7',
              _b(quests['confessShared']) ? 1 : 0),
          const SizedBox(height: 6),
          const Text(
              'المهام بتتحسب تلقائياً وانت بتستخدم التطبيق زي الويب بالظبط.',
              style: _muted),
        ]),
      ),
      _section('🏅 الشارات'),
      Wrap(
        spacing: 9,
        runSpacing: 9,
        children: [
          for (final (name, unlocked, desc) in badges)
            Opacity(
              opacity: unlocked ? 1 : 0.42,
              child: Glass(
                radius: 18,
                padding:
                    const EdgeInsets.symmetric(horizontal: 13, vertical: 10),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text(unlocked ? name : '🔒 $name',
                      style: const TextStyle(
                          color: Colors.white,
                          fontSize: 13,
                          fontWeight: FontWeight.w800)),
                  Text(desc, style: _muted),
                ]),
              ),
            ),
        ],
      ),
      _section('🏆 لوحة أساطير NXL (Top 10)'),
      if (_loading)
        const Center(
            child: Padding(
                padding: EdgeInsets.all(18),
                child: CircularProgressIndicator(color: kPink)))
      else if (_board.isEmpty)
        _empty('لسه مفيش ترتيب متاح — جرّب وانت متصل بالنت')
      else
        Glass(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Column(children: [
            for (var idx = 0; idx < _board.length; idx++) ...[
              if (idx > 0) const Divider(color: Colors.white10, height: 1),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 9),
                child: Row(children: [
                  SizedBox(
                    width: 34,
                    child: Text(
                        idx == 0
                            ? '🥇'
                            : idx == 1
                                ? '🥈'
                                : idx == 2
                                    ? '🥉'
                                    : '${idx + 1}',
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 16,
                            fontWeight: FontWeight.w900)),
                  ),
                  Avatar(
                      url: _s(_board[idx]['avatarUrl']),
                      name: _s(_board[idx]['nickname']),
                      size: 38),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                              _s(_board[idx]['nickname']).isEmpty
                                  ? 'مستخدم'
                                  : _s(_board[idx]['nickname']),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800)),
                          if (_s(_board[idx]['username']).isNotEmpty)
                            Text('@${_board[idx]['username']}',
                                style: _muted,
                                textDirection: TextDirection.ltr),
                        ]),
                  ),
                  Text('${_i(_board[idx]['points'])} 🪙',
                      style: const TextStyle(
                          color: Color(0xFFFFC46B),
                          fontWeight: FontWeight.w900)),
                ]),
              ),
            ],
          ]),
        ),
      _section('📒 آخر حركات المحفظة'),
      if (!_loading && _ledger.isEmpty)
        _empty('لا توجد حركات مسجلة بعد')
      else
        Glass(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Column(children: [
            for (var idx = 0; idx < _ledger.length; idx++) ...[
              if (idx > 0) const Divider(color: Colors.white10, height: 1),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 9),
                child: Row(children: [
                  Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                              _s(_ledger[idx]['note']).isNotEmpty
                                  ? _s(_ledger[idx]['note'])
                                  : _s(_ledger[idx]['type']).isNotEmpty
                                      ? _s(_ledger[idx]['type'])
                                      : 'عملية',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: _white),
                          Text(timeAgo(_ledger[idx]['timestamp']),
                              style: _muted),
                        ]),
                  ),
                  Builder(builder: (_) {
                    final d = _i(_ledger[idx]['deltaCoins']);
                    return Text('${d >= 0 ? '+' : ''}$d عملة',
                        style: TextStyle(
                            color: d >= 0
                                ? const Color(0xFF4ADE80)
                                : const Color(0xFFFB7185),
                            fontWeight: FontWeight.w900));
                  }),
                ]),
              ),
            ],
          ]),
        ),
      const SizedBox(height: 16),
      _ghostBtn('🔄 تحديث', () {
        setState(() => _loading = true);
        _load();
      }),
    ]);
  }

  Widget _questRow(String label, String reward, double progress,
      {String? detail}) {
    final done = progress >= 1;
    return Row(children: [
      Icon(
          done
              ? Icons.check_circle_rounded
              : Icons.radio_button_unchecked_rounded,
          color: done ? const Color(0xFF4ADE80) : Colors.white38,
          size: 23),
      const SizedBox(width: 10),
      Expanded(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label,
              style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  decoration: done ? TextDecoration.lineThrough : null)),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress.clamp(0, 1),
              minHeight: 6,
              backgroundColor: Colors.white.withValues(alpha: 0.1),
              valueColor: AlwaysStoppedAnimation(
                  done ? const Color(0xFF4ADE80) : kOrange),
            ),
          ),
        ]),
      ),
      const SizedBox(width: 10),
      Text(detail == null ? reward : '$detail • $reward',
          style: const TextStyle(
              color: Color(0xFFFFC46B), fontWeight: FontWeight.w900)),
    ]);
  }
}

// ===========================================================================
// 2) Games: XO vs CPU (minimax), memory match, snake, reflex tap.
//    Best results persist locally in SharedPreferences (api.prefs).
// ===========================================================================

class GamesScreen extends StatefulWidget {
  const GamesScreen(
      {super.key,
      required this.api,
      this.profile = const {},
      this.online = true});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  @override
  State<GamesScreen> createState() => _GamesScreenState();
}

class _GamesScreenState extends State<GamesScreen> {
  int _game = 0;
  static const _tabs = [
    ('❌⭕', 'إكس-أو'),
    ('🧠', 'الذاكرة'),
    ('🐍', 'الثعبان'),
    ('⚡', 'البرق'),
  ];

  @override
  Widget build(BuildContext context) {
    final prefs = widget.api.prefs;
    return _page([
      OfflineBanner(online: widget.online),
      _title(
          'صالة الألعاب 🎮', 'العب وتحدّى نفسك — أفضل نتائجك محفوظة على جهازك'),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          for (var i = 0; i < _tabs.length; i++) ...[
            if (i > 0) const SizedBox(width: 9),
            GestureDetector(
              onTap: () => setState(() => _game = i),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                padding:
                    const EdgeInsets.symmetric(horizontal: 17, vertical: 11),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(999),
                  gradient: _game == i
                      ? const LinearGradient(colors: [kPink, kOrange])
                      : null,
                  color:
                      _game == i ? null : Colors.white.withValues(alpha: 0.08),
                  border:
                      Border.all(color: Colors.white.withValues(alpha: 0.22)),
                ),
                child: Text('${_tabs[i].$1} ${_tabs[i].$2}',
                    style: const TextStyle(
                        color: Colors.white, fontWeight: FontWeight.w800)),
              ),
            ),
          ],
        ]),
      ),
      const SizedBox(height: 16),
      switch (_game) {
        0 => _XoGame(prefs: prefs),
        1 => _MemoryGame(prefs: prefs),
        2 => _SnakeGame(prefs: prefs),
        _ => _ReflexGame(prefs: prefs),
      },
    ]);
  }
}

Widget _scoreBar(String left, String right) => Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Text(left,
            style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w800,
                fontSize: 14.5)),
        Text(right,
            style: const TextStyle(
                color: Color(0xFFFFC46B),
                fontWeight: FontWeight.w800,
                fontSize: 13.5)),
      ]),
    );

// ---- XO vs computer (unbeatable-ish minimax with a little randomness) ----
class _XoGame extends StatefulWidget {
  const _XoGame({required this.prefs});
  final SharedPreferences prefs;
  @override
  State<_XoGame> createState() => _XoGameState();
}

class _XoGameState extends State<_XoGame> {
  List<String> _b = List.filled(9, '');
  String _status = 'دورك يا بطل ❌';
  bool _over = false;
  int _wins = 0, _losses = 0, _draws = 0;

  static const _lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  String? _winner(List<String> b) {
    for (final l in _lines) {
      if (b[l[0]].isNotEmpty && b[l[0]] == b[l[1]] && b[l[1]] == b[l[2]]) {
        return b[l[0]];
      }
    }
    return b.every((c) => c.isNotEmpty) ? 'draw' : null;
  }

  int _minimax(List<String> b, bool cpuTurn) {
    final w = _winner(b);
    if (w == 'O') return 10;
    if (w == 'X') return -10;
    if (w == 'draw') return 0;
    var best = cpuTurn ? -100 : 100;
    for (var i = 0; i < 9; i++) {
      if (b[i].isNotEmpty) continue;
      b[i] = cpuTurn ? 'O' : 'X';
      final score = _minimax(b, !cpuTurn);
      b[i] = '';
      best = cpuTurn ? max(best, score) : min(best, score);
    }
    return best;
  }

  void _tap(int i) {
    if (_over || _b[i].isNotEmpty) return;
    HapticFeedback.selectionClick();
    setState(() {
      _b[i] = 'X';
      if (_finish()) return;
      _status = 'الكمبيوتر بيفكر… ⭕';
    });
    Future.delayed(const Duration(milliseconds: 380), () {
      if (!mounted || _over) return;
      final empty = [
        for (var j = 0; j < 9; j++)
          if (_b[j].isEmpty) j
      ];
      if (empty.isEmpty) return;
      // 15% casual mistake so winning is actually possible.
      int move;
      if (Random().nextDouble() < 0.15) {
        move = empty[Random().nextInt(empty.length)];
      } else {
        var bestScore = -100;
        move = empty.first;
        for (final j in empty) {
          _b[j] = 'O';
          final score = _minimax(_b, false);
          _b[j] = '';
          if (score > bestScore) {
            bestScore = score;
            move = j;
          }
        }
      }
      setState(() {
        _b[move] = 'O';
        if (!_finish()) _status = 'دورك يا بطل ❌';
      });
    });
  }

  bool _finish() {
    final w = _winner(_b);
    if (w == null) return false;
    _over = true;
    if (w == 'X') {
      _wins++;
      _status = '🎉 كسبت! أنت الأسطورة';
      final best = widget.prefs.getInt('tools_best_xo_wins') ?? 0;
      if (_wins > best) widget.prefs.setInt('tools_best_xo_wins', _wins);
    } else if (w == 'O') {
      _losses++;
      _status = '😅 الكمبيوتر كسب… حاول تاني';
    } else {
      _draws++;
      _status = '🤝 تعادل! لعبة قوية';
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final best = widget.prefs.getInt('tools_best_xo_wins') ?? 0;
    return Glass(
      radius: 28,
      padding: const EdgeInsets.all(18),
      child: Column(children: [
        _scoreBar('❌ أنت $_wins  •  ⭕ الكمبيوتر $_losses  •  🤝 $_draws',
            '🏆 أفضل سلسلة فوز: $best'),
        Text(_status,
            style: const TextStyle(
                color: Colors.white,
                fontSize: 17,
                fontWeight: FontWeight.w900)),
        const SizedBox(height: 14),
        Directionality(
          textDirection: TextDirection.ltr,
          child: GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: 9,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3, mainAxisSpacing: 10, crossAxisSpacing: 10),
            itemBuilder: (_, i) => GestureDetector(
              onTap: () => _tap(i),
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  color: Colors.black.withValues(alpha: 0.32),
                  border: Border.all(
                      color: _b[i] == 'X'
                          ? kPink.withValues(alpha: 0.7)
                          : _b[i] == 'O'
                              ? kOrange.withValues(alpha: 0.7)
                              : Colors.white.withValues(alpha: 0.14),
                      width: 1.4),
                ),
                child: Center(
                  child: Text(_b[i],
                      style: TextStyle(
                          fontSize: 42,
                          fontWeight: FontWeight.w900,
                          color: _b[i] == 'X' ? kPink : kOrange)),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),
        _gradBtn(
            '🔄 جولة جديدة',
            () => setState(() {
                  _b = List.filled(9, '');
                  _over = false;
                  _status = 'دورك يا بطل ❌';
                })),
      ]),
    );
  }
}

// ---- Memory match ----
class _MemoryGame extends StatefulWidget {
  const _MemoryGame({required this.prefs});
  final SharedPreferences prefs;
  @override
  State<_MemoryGame> createState() => _MemoryGameState();
}

class _MemoryGameState extends State<_MemoryGame> {
  static const _icons = ['🍓', '🚀', '🎸', '⚽', '🌙', '🍕'];
  List<String> _deck = [];
  final Set<int> _open = {};
  final Set<int> _matched = {};
  int _moves = 0;
  bool _lock = false;

  @override
  void initState() {
    super.initState();
    _reset();
  }

  void _reset() {
    _deck = [..._icons, ..._icons]..shuffle(Random());
    _open.clear();
    _matched.clear();
    _moves = 0;
    _lock = false;
  }

  void _tap(int i) {
    if (_lock || _open.contains(i) || _matched.contains(i)) return;
    HapticFeedback.selectionClick();
    setState(() => _open.add(i));
    if (_open.length < 2) return;
    _moves++;
    final pair = _open.toList();
    if (_deck[pair[0]] == _deck[pair[1]]) {
      setState(() {
        _matched.addAll(pair);
        _open.clear();
      });
      if (_matched.length == _deck.length) {
        final best = widget.prefs.getInt('tools_best_memory_moves') ?? 0;
        if (best == 0 || _moves < best) {
          widget.prefs.setInt('tools_best_memory_moves', _moves);
        }
        _snack(context, '🎉 خلصتها في $_moves حركة!');
      }
    } else {
      _lock = true;
      Future.delayed(const Duration(milliseconds: 750), () {
        if (!mounted) return;
        setState(() {
          _open.clear();
          _lock = false;
        });
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final best = widget.prefs.getInt('tools_best_memory_moves') ?? 0;
    final done = _matched.length == _deck.length && _deck.isNotEmpty;
    return Glass(
      radius: 28,
      padding: const EdgeInsets.all(18),
      child: Column(children: [
        _scoreBar('🧠 الحركات: $_moves  •  الأزواج: ${_matched.length ~/ 2}/6',
            best == 0 ? '🏆 لسه مفيش رقم قياسي' : '🏆 الأفضل: $best حركة'),
        if (done)
          const Padding(
            padding: EdgeInsets.only(bottom: 12),
            child: Text('🎉 ذاكرة حديد! كسبت',
                style: TextStyle(
                    color: Colors.white,
                    fontSize: 17,
                    fontWeight: FontWeight.w900)),
          ),
        Directionality(
          textDirection: TextDirection.ltr,
          child: GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _deck.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 4, mainAxisSpacing: 10, crossAxisSpacing: 10),
            itemBuilder: (_, i) {
              final shown = _open.contains(i) || _matched.contains(i);
              return GestureDetector(
                onTap: () => _tap(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 240),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(18),
                    gradient: shown
                        ? null
                        : const LinearGradient(colors: [kPink, kOrange]),
                    color: shown
                        ? (_matched.contains(i)
                            ? const Color(0xFF14532D)
                            : Colors.black.withValues(alpha: 0.4))
                        : null,
                    border:
                        Border.all(color: Colors.white.withValues(alpha: 0.2)),
                  ),
                  child: Center(
                      child: Text(shown ? _deck[i] : '؟',
                          style: const TextStyle(
                              fontSize: 27,
                              color: Colors.white,
                              fontWeight: FontWeight.w900))),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 16),
        _gradBtn('🔄 خلّط والعب تاني', () => setState(_reset)),
      ]),
    );
  }
}

// ---- Snake ----
class _SnakeGame extends StatefulWidget {
  const _SnakeGame({required this.prefs});
  final SharedPreferences prefs;
  @override
  State<_SnakeGame> createState() => _SnakeGameState();
}

class _SnakeGameState extends State<_SnakeGame> {
  static const _n = 15;
  List<Point<int>> _snake = [];
  Point<int> _food = const Point(10, 7);
  Point<int> _dir = const Point(1, 0);
  Point<int> _nextDir = const Point(1, 0);
  Timer? _timer;
  bool _running = false;
  bool _dead = false;
  int _score = 0;

  @override
  void initState() {
    super.initState();
    _reset();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _reset() {
    _timer?.cancel();
    _snake = [const Point(7, 7), const Point(6, 7), const Point(5, 7)];
    _dir = const Point(1, 0);
    _nextDir = const Point(1, 0);
    _score = 0;
    _dead = false;
    _running = false;
    _placeFood();
  }

  void _placeFood() {
    final r = Random();
    do {
      _food = Point(r.nextInt(_n), r.nextInt(_n));
    } while (_snake.contains(_food));
  }

  void _startPause() {
    if (_dead) {
      setState(_reset);
      return;
    }
    setState(() => _running = !_running);
    _timer?.cancel();
    if (_running) {
      _timer =
          Timer.periodic(const Duration(milliseconds: 210), (_) => _step());
    }
  }

  void _step() {
    if (!mounted) return;
    _dir = _nextDir;
    final head = Point(_snake.first.x + _dir.x, _snake.first.y + _dir.y);
    final hitWall = head.x < 0 || head.y < 0 || head.x >= _n || head.y >= _n;
    if (hitWall || _snake.contains(head)) {
      _timer?.cancel();
      final best = widget.prefs.getInt('tools_best_snake') ?? 0;
      if (_score > best) widget.prefs.setInt('tools_best_snake', _score);
      setState(() {
        _dead = true;
        _running = false;
      });
      return;
    }
    setState(() {
      _snake.insert(0, head);
      if (head == _food) {
        _score += 10;
        HapticFeedback.selectionClick();
        _placeFood();
      } else {
        _snake.removeLast();
      }
    });
  }

  void _turn(Point<int> d) {
    if (d.x == -_dir.x && d.y == -_dir.y) return; // no instant reverse
    _nextDir = d;
  }

  @override
  Widget build(BuildContext context) {
    final best = widget.prefs.getInt('tools_best_snake') ?? 0;
    return Glass(
      radius: 28,
      padding: const EdgeInsets.all(18),
      child: Column(children: [
        _scoreBar('🐍 النقاط: $_score', '🏆 الأفضل: ${max(best, _score)}'),
        GestureDetector(
          onVerticalDragEnd: (d) {
            final v = d.primaryVelocity ?? 0;
            if (v.abs() > 60) _turn(Point(0, v > 0 ? 1 : -1));
          },
          onHorizontalDragEnd: (d) {
            final v = d.primaryVelocity ?? 0;
            if (v.abs() > 60) _turn(Point(v > 0 ? 1 : -1, 0));
          },
          child: AspectRatio(
            aspectRatio: 1,
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(20),
                color: Colors.black.withValues(alpha: 0.42),
                border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
              ),
              child: CustomPaint(
                painter: _SnakePainter(_snake, _food, _n),
                child: _dead
                    ? const Center(
                        child: Text('💥 خبطت! العب تاني',
                            style: TextStyle(
                                color: Colors.white,
                                fontSize: 19,
                                fontWeight: FontWeight.w900)))
                    : null,
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Directionality(
          textDirection: TextDirection.ltr,
          child: Column(children: [
            _dirBtn(Icons.keyboard_arrow_up_rounded, const Point(0, -1)),
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              _dirBtn(Icons.keyboard_arrow_left_rounded, const Point(-1, 0)),
              const SizedBox(width: 52),
              _dirBtn(Icons.keyboard_arrow_right_rounded, const Point(1, 0)),
            ]),
            _dirBtn(Icons.keyboard_arrow_down_rounded, const Point(0, 1)),
          ]),
        ),
        const SizedBox(height: 12),
        _gradBtn(
            _dead
                ? '🔄 العب تاني'
                : _running
                    ? '⏸️ إيقاف مؤقت'
                    : '▶️ ابدأ',
            _startPause),
        const SizedBox(height: 6),
        const Text('اسحب على اللوحة أو استخدم الأسهم — كُل التفاح 🍎 ومتخبطش!',
            style: _muted),
      ]),
    );
  }

  Widget _dirBtn(IconData icon, Point<int> d) => IconButton(
        onPressed: () => _turn(d),
        icon: Icon(icon, color: Colors.white, size: 34),
        style: IconButton.styleFrom(
            backgroundColor: Colors.white.withValues(alpha: 0.09)),
      );
}

class _SnakePainter extends CustomPainter {
  _SnakePainter(this.snake, this.food, this.n);
  final List<Point<int>> snake;
  final Point<int> food;
  final int n;
  @override
  void paint(Canvas canvas, Size size) {
    final cell = size.width / n;
    final foodPaint = Paint()..color = const Color(0xFFFF3B5C);
    canvas.drawCircle(Offset((food.x + 0.5) * cell, (food.y + 0.5) * cell),
        cell * 0.36, foodPaint);
    for (var i = snake.length - 1; i >= 0; i--) {
      final p = snake[i];
      final paint = Paint()
        ..color = i == 0
            ? kOrange
            : Color.lerp(kPink, kOrange, i / max(1, snake.length))!;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
            Rect.fromLTWH(
                p.x * cell + 1.5, p.y * cell + 1.5, cell - 3, cell - 3),
            Radius.circular(cell * 0.32)),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_SnakePainter old) => true;
}

// ---- Reflex tap ----
class _ReflexGame extends StatefulWidget {
  const _ReflexGame({required this.prefs});
  final SharedPreferences prefs;
  @override
  State<_ReflexGame> createState() => _ReflexGameState();
}

class _ReflexGameState extends State<_ReflexGame> {
  Timer? _timer;
  int _score = 0;
  int _secondsLeft = 15;
  bool _running = false;
  bool _finished = false;
  double _x = 0.5, _y = 0.5; // 0..1 target position

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _start() {
    _timer?.cancel();
    setState(() {
      _score = 0;
      _secondsLeft = 15;
      _running = true;
      _finished = false;
      _moveTarget();
    });
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _secondsLeft--);
      if (_secondsLeft <= 0) {
        _timer?.cancel();
        final best = widget.prefs.getInt('tools_best_reflex') ?? 0;
        if (_score > best) widget.prefs.setInt('tools_best_reflex', _score);
        setState(() {
          _running = false;
          _finished = true;
        });
      }
    });
  }

  void _moveTarget() {
    final r = Random();
    _x = 0.08 + r.nextDouble() * 0.84;
    _y = 0.1 + r.nextDouble() * 0.8;
  }

  @override
  Widget build(BuildContext context) {
    final best = widget.prefs.getInt('tools_best_reflex') ?? 0;
    return Glass(
      radius: 28,
      padding: const EdgeInsets.all(18),
      child: Column(children: [
        _scoreBar(
            '⚡ النقاط: $_score  •  ⏱️ ${_running ? _secondsLeft : 15} ثانية',
            '🏆 الأفضل: ${max(best, _score)}'),
        Container(
          height: 300,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            color: Colors.black.withValues(alpha: 0.42),
            border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
          ),
          child: LayoutBuilder(builder: (context, box) {
            if (!_running) {
              return Center(
                child: Text(
                    _finished
                        ? '🏁 خلصت! جبت $_score نقطة'
                        : 'اضغط ابدأ واضرب الهدف ⚡\nأسرع ما يمكن في 15 ثانية',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                        height: 1.6)),
              );
            }
            const size = 62.0;
            return Stack(children: [
              Positioned(
                left: _x * (box.maxWidth - size),
                top: _y * (box.maxHeight - size),
                child: GestureDetector(
                  onTap: () {
                    HapticFeedback.selectionClick();
                    setState(() {
                      _score++;
                      _moveTarget();
                    });
                  },
                  child: Container(
                    width: size,
                    height: size,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const LinearGradient(colors: [kPink, kOrange]),
                      boxShadow: [
                        BoxShadow(
                            color: kPink.withValues(alpha: 0.65),
                            blurRadius: 22)
                      ],
                    ),
                    child: const Center(
                        child: Text('⚡', style: TextStyle(fontSize: 29))),
                  ),
                ),
              ),
            ]);
          }),
        ),
        const SizedBox(height: 14),
        _gradBtn(_running ? '🔄 ابدأ من جديد' : '▶️ ابدأ الجولة', _start),
      ]),
    );
  }
}

// ===========================================================================
// 3) Love card / compatibility + wedding contracts (same fields as web)
// ===========================================================================

class LoveScreen extends StatefulWidget {
  const LoveScreen(
      {super.key,
      required this.api,
      this.profile = const {},
      this.online = true});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  @override
  State<LoveScreen> createState() => _LoveScreenState();
}

class _LoveScreenState extends State<LoveScreen> {
  final _name1 = TextEditingController();
  final _name2 = TextEditingController();
  final _secondName = TextEditingController();
  final _secondUser = TextEditingController();
  final _clause = TextEditingController();
  List<String> _quotes = const [
    'الحب الحقيقي بيبان في التفاصيل الصغيرة قبل الكلام الكبير 💞',
    'أجمل صدفة في الدنيا إن قلبين يلاقوا بعض في الوقت الصح ✨',
    'معاك، الأيام العادية بتبقى أعياد 🎉',
    'إنت مش بس حبيبي، إنت راحة بالي 🌙',
    'كل الطرق بتودّي لقلبك مهما لفيت 💘',
  ];
  int? _percent;
  String _quote = '';
  List<Map<String, dynamic>> _contracts = [];
  bool _loading = true;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _name1.text = _s(widget.profile['nickname']);
    _load();
  }

  @override
  void dispose() {
    for (final c in [_name1, _name2, _secondName, _secondUser, _clause]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final data = await widget.api.getCached('love_card_quotes');
      if (data is Map) {
        final list = <String>[];
        for (final v in data.values) {
          final text = v is String ? v.trim() : _s((v as Map?)?['text']).trim();
          if (text.isNotEmpty) list.add(text);
        }
        if (list.isNotEmpty) _quotes = list;
      } else if (data is List) {
        final list = data
            .map(
                (v) => v is String ? v.trim() : _s((v as Map?)?['text']).trim())
            .where((t) => t.isNotEmpty)
            .toList();
        if (list.isNotEmpty) _quotes = list;
      }
    } catch (_) {}
    await _loadContracts();
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _loadContracts() async {
    try {
      final data = await widget.api.getCached('wedding_contracts',
          query: {'orderBy': r'"$key"', 'limitToLast': '15'});
      _contracts = _mapList(data);
    } catch (_) {}
    if (mounted) setState(() {});
  }

  void _calc() {
    final a = _name1.text.trim();
    final b = _name2.text.trim();
    if (a.isEmpty || b.isEmpty) {
      _snack(context, '⚠️ اكتب الاسمين الأول');
      return;
    }
    // Deterministic hash so the same pair always gets the same percent.
    final pair = ([a.toLowerCase(), b.toLowerCase()]..sort()).join('❤️');
    var hash = 0;
    for (final unit in pair.codeUnits) {
      hash = (hash * 31 + unit) & 0x7fffffff;
    }
    setState(() {
      _percent = 55 + (hash % 46); // 55..100, always a happy card
      _quote = _quotes[hash % _quotes.length];
    });
    HapticFeedback.mediumImpact();
  }

  String get _verdict {
    final p = _percent ?? 0;
    if (p >= 95) return '💍 دي مش صدفة… ده قدر!';
    if (p >= 88) return '🔥 كيميا نارية بينكم';
    if (p >= 78) return '💖 توافق جميل ويكبر مع الوقت';
    if (p >= 68) return '🌸 بداية حلوة محتاجة اهتمام';
    return '🌱 بذرة حب… اسقوها بالاهتمام';
  }

  Future<void> _createContract() async {
    final api = widget.api;
    if (api.uid == null) {
      _snack(context, '⚠️ سجّل دخول الأول');
      return;
    }
    final firstName = _name1.text.trim().isNotEmpty
        ? _name1.text.trim()
        : _s(widget.profile['nickname']);
    final secondName = _secondName.text.trim();
    final secondUser =
        _secondUser.text.trim().replaceAll('@', '').toLowerCase();
    if (firstName.isEmpty || secondName.isEmpty || secondUser.isEmpty) {
      _snack(context, '⚠️ كمّل اسم الطرف التاني واليوزر بتاعه');
      return;
    }
    setState(() => _sending = true);
    try {
      // Resolve the second party exactly like the web (usernames/{handle}).
      final secondUid = await api.get('usernames/$secondUser');
      if (secondUid is! String || secondUid.isEmpty) {
        if (mounted) _snack(context, '⚠️ اليوزر ده مش موجود على NXL');
        return;
      }
      if (secondUid == api.uid) {
        if (mounted) _snack(context, '⚠️ مينفعش عقد مع نفسك 😄');
        return;
      }
      Map<String, dynamic> second = {};
      try {
        final raw = await api.get('users/$secondUid');
        if (raw is Map) second = raw.cast<String, dynamic>();
      } catch (_) {}
      final myGender = _s(widget.profile['privateGender']);
      final secondGender = _s(second['privateGender']);
      if (myGender.isNotEmpty &&
          secondGender.isNotEmpty &&
          myGender == secondGender) {
        if (mounted) {
          _snack(context, '⚠️ غير مسموح بعقد جواز بين ذكر وذكر أو أنثى وأنثى');
        }
        return;
      }
      final clause = _clause.text.trim().isNotEmpty
          ? _clause.text.trim()
          : _quotes[Random().nextInt(_quotes.length)];
      // Same field shape as Nxl.html wedding_contracts push.
      await api.push('wedding_contracts', {
        'contractCode': 'NXL-MAR-${100000 + Random().nextInt(900000)}',
        'firstName': firstName,
        'firstUser': '@${_s(widget.profile['username'])}',
        'firstUid': api.uid,
        'firstGender': myGender,
        'secondName': secondName,
        'secondUser': '@$secondUser',
        'secondUid': secondUid,
        'secondGender': secondGender.isNotEmpty
            ? secondGender
            : (myGender == 'male' ? 'female' : 'male'),
        'clause': clause,
        'firstApproved': true,
        'firstSignature': firstName,
        'firstFingerprint':
            'FP-${api.uid!.substring(0, min(6, api.uid!.length)).toUpperCase()}',
        'secondApproved': false,
        'secondSignature': '',
        'secondFingerprint': '',
        'adminVerified': false,
        'adminSeal': '',
        'creatorUid': api.uid,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      });
      if (mounted) {
        _snack(context, '💍 اتبعت العقد! مستني موافقة الطرف التاني');
        _secondName.clear();
        _secondUser.clear();
        _clause.clear();
      }
      await _loadContracts();
    } catch (_) {
      if (mounted)
        _snack(context, '⚠️ معرفناش نبعت العقد — اتأكد من النت وحاول تاني');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _approve(Map<String, dynamic> c) async {
    final api = widget.api;
    if (api.uid == null || _s(c['secondUid']) != api.uid) return;
    try {
      await api.patch('wedding_contracts/${c['id']}', {
        'secondApproved': true,
        'secondSignature': _s(widget.profile['nickname']).isNotEmpty
            ? _s(widget.profile['nickname'])
            : _s(c['secondName']),
        'secondFingerprint':
            'FP-${api.uid!.substring(0, min(6, api.uid!.length)).toUpperCase()}',
        'secondApprovedAt': DateTime.now().millisecondsSinceEpoch,
      });
      if (mounted) _snack(context, '✅ تمت موافقتك وتفعيل العقد 💞');
      await _loadContracts();
    } catch (_) {
      if (mounted) _snack(context, '⚠️ حصلت مشكلة — حاول تاني');
    }
  }

  @override
  Widget build(BuildContext context) {
    return _page([
      OfflineBanner(online: widget.online),
      _title('الحب والتوافق 💖', 'بطاقة توافق وعقد جواز إلكتروني على NXL'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child: Column(children: [
          _field(_name1, 'اسمك', icon: Icons.person_rounded),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: Text('❤️', style: TextStyle(fontSize: 22)),
          ),
          _field(_name2, 'اسم الطرف التاني', icon: Icons.favorite_rounded),
          const SizedBox(height: 14),
          _gradBtn('✨ احسب التوافق', _calc),
          if (_percent != null) ...[
            const SizedBox(height: 18),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(24),
                gradient: const LinearGradient(
                    begin: Alignment.topRight,
                    end: Alignment.bottomLeft,
                    colors: [
                      Color(0xFF3B0A24),
                      Color(0xFF17101F),
                      Color(0xFF2A1205)
                    ]),
                border: Border.all(
                    color: kPink.withValues(alpha: 0.65), width: 1.4),
              ),
              child: Column(children: [
                Text('${_name1.text.trim()}  ❤️  ${_name2.text.trim()}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.w900)),
                const SizedBox(height: 8),
                Text('$_percent%',
                    style: const TextStyle(
                        color: kPink,
                        fontSize: 54,
                        fontWeight: FontWeight.w900)),
                Text(_verdict,
                    style: const TextStyle(
                        color: Color(0xFFFFC46B),
                        fontSize: 15,
                        fontWeight: FontWeight.w800)),
                const SizedBox(height: 10),
                Text(_quote,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                        color: Color(0xFFFBCFE8), fontSize: 13.5, height: 1.7)),
              ]),
            ),
          ],
        ]),
      ),
      _section('💍 عقد جواز إلكتروني'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child: Column(children: [
          const Align(
            alignment: AlignmentDirectional.centerStart,
            child: Text('📜 بيانات الطرف التاني (ذكر وأنثى فقط)',
                style: TextStyle(
                    color: Color(0xFFFFC46B), fontWeight: FontWeight.w800)),
          ),
          const SizedBox(height: 12),
          _field(_secondName, 'اسم الطرف التاني', icon: Icons.person_rounded),
          const SizedBox(height: 10),
          _field(_secondUser, 'يوزر الطرف التاني على NXL (@...)',
              icon: Icons.alternate_email_rounded),
          const SizedBox(height: 10),
          _field(_clause, 'بند العقد أو ميثاق الارتباط (اختياري)',
              icon: Icons.description_rounded, maxLines: 2),
          const SizedBox(height: 14),
          _gradBtn(_sending ? '⏳ جاري الإرسال…' : '💍 إرسال العقد للموافقة',
              _sending ? null : _createContract),
        ]),
      ),
      _section('📜 أحدث العقود'),
      if (_loading)
        const Center(
            child: Padding(
                padding: EdgeInsets.all(18),
                child: CircularProgressIndicator(color: kPink)))
      else if (_contracts.isEmpty)
        _empty('لسه مفيش عقود — كونوا أول عقد على NXL 💞')
      else
        for (final c in _contracts.take(5)) ...[
          Glass(
            radius: 24,
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                const Text('💍', style: TextStyle(fontSize: 20)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                      '${_s(c['firstName'])} (${_s(c['firstUser'])}) 💞 ${_s(c['secondName'])} (${_s(c['secondUser'])})',
                      style: const TextStyle(
                          color: Colors.white, fontWeight: FontWeight.w800)),
                ),
              ]),
              if (_s(c['clause']).isNotEmpty) ...[
                const SizedBox(height: 7),
                Text(_s(c['clause']),
                    style: const TextStyle(
                        color: Color(0xFFFBCFE8), fontSize: 13, height: 1.6)),
              ],
              const SizedBox(height: 9),
              Wrap(spacing: 8, runSpacing: 6, children: [
                _chip(_s(c['contractCode']).isEmpty
                    ? 'NXL-MAR'
                    : _s(c['contractCode'])),
                _chip(_b(c['firstApproved']) && _b(c['secondApproved'])
                    ? '✅ الطرفين وافقوا'
                    : '⏳ مستني موافقة الطرف التاني'),
                if (_b(c['adminVerified'])) _chip('🛡️ موثّق من الإدارة'),
                _chip(timeAgo(c['timestamp'])),
              ]),
              if (_s(c['secondUid']) == widget.api.uid &&
                  !_b(c['secondApproved'])) ...[
                const SizedBox(height: 12),
                _gradBtn('✍️ أوافق وأوقّع العقد', () => _approve(c)),
              ],
            ]),
          ),
          const SizedBox(height: 11),
        ],
    ]);
  }

  Widget _chip(String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: Colors.white.withValues(alpha: 0.09),
          border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
        ),
        child: Text(text,
            style: const TextStyle(color: Colors.white70, fontSize: 11.5)),
      );
}

// ===========================================================================
// 4) AI chat: smart local Arabic replies + Gemini REST when a key exists in
//    admin_config/geminiApiKey (same endpoints/headers as callNxlGeminiApi),
//    with local fallback on any failure. The key is never logged or shown.
// ===========================================================================

class AiChatScreen extends StatefulWidget {
  const AiChatScreen(
      {super.key,
      required this.api,
      this.profile = const {},
      this.online = true});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  @override
  State<AiChatScreen> createState() => _AiChatScreenState();
}

class _AiChatScreenState extends State<AiChatScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final List<({bool mine, String text})> _msgs = [
    (
      mine: false,
      text:
          'أهلاً بيك في NXL ✨ أنا مساعدك الذكي، اسألني عن أي حاجة أو جرّب: «احسب 15×4» أو «قولي نكتة» أو «إزاي أكسب عملات؟»'
    ),
  ];
  bool _thinking = false;
  bool _usedGemini = false;

  static const _endpoints = [
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
  ];

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(_scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 320), curve: Curves.easeOut);
      }
    });
  }

  Future<void> _send([String? preset]) async {
    final text = (preset ?? _input.text).trim();
    if (text.isEmpty || _thinking) return;
    _input.clear();
    setState(() {
      _msgs.add((mine: true, text: text));
      _thinking = true;
    });
    _toBottom();
    String? reply;
    try {
      reply = await _gemini(text);
    } catch (_) {
      reply = null;
    }
    reply ??= _localBrain(text);
    if (!mounted) return;
    setState(() {
      _thinking = false;
      _msgs.add((mine: false, text: reply!));
    });
    _toBottom();
  }

  Future<String?> _gemini(String text) async {
    String key = '';
    try {
      final raw = await widget.api.get('admin_config/geminiApiKey');
      if (raw is String) key = raw.trim();
    } catch (_) {
      return null;
    }
    if (key.isEmpty) return null;
    final history = _msgs
        .where((m) => m.text.isNotEmpty)
        .toList()
        .reversed
        .take(10)
        .toList()
        .reversed
        .map((m) => {
              'role': m.mine ? 'user' : 'model',
              'parts': [
                {'text': m.text}
              ]
            })
        .toList();
    // The just-sent message is already in _msgs; avoid duplicating it.
    if (history.isEmpty ||
        (history.last['parts'] as List).first['text'] != text) {
      history.add({
        'role': 'user',
        'parts': [
          {'text': text}
        ]
      });
    }
    final payload = {
      'systemInstruction': {
        'parts': [
          {
            'text':
                'أنت مساعد NXL الذكي داخل تطبيق اجتماعي عربي. رد بالعربية (لهجة مصرية خفيفة وودودة)، باختصار ووضوح، وساعد المستخدم في استخدام التطبيق والحياة اليومية. لا تخترع أحاديث أو آيات.'
          }
        ]
      },
      'contents': history,
      'generationConfig': {'temperature': 0.85, 'maxOutputTokens': 500},
    };
    for (final url in _endpoints) {
      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 12);
      try {
        final req = await client
            .postUrl(Uri.parse(url))
            .timeout(const Duration(seconds: 20));
        req.headers.contentType = ContentType.json;
        req.headers.set('x-goog-api-key', key);
        req.write(jsonEncode(payload));
        final res = await req.close().timeout(const Duration(seconds: 25));
        final body = await res.transform(utf8.decoder).join();
        if (res.statusCode >= 400) continue;
        final data = jsonDecode(body);
        final parts = data?['candidates']?[0]?['content']?['parts'];
        if (parts is List) {
          final out = parts.map((p) => _s(p?['text'])).join('').trim();
          if (out.isNotEmpty) {
            _usedGemini = true;
            return out;
          }
        }
      } catch (_) {
        continue;
      } finally {
        client.close(force: true);
      }
    }
    return null;
  }

  String _localBrain(String raw) {
    final t = raw.trim();
    final low = t.toLowerCase();
    bool has(List<String> words) => words.any(low.contains);
    final name = _s(widget.profile['nickname']);
    final hi = name.isEmpty ? '' : ' يا $name';

    // Simple arithmetic: احسب 15×4 / 12+8 / 100/4
    final math = RegExp(r'(-?\d+(?:\.\d+)?)\s*([+\-*/x×÷])\s*(-?\d+(?:\.\d+)?)')
        .firstMatch(t.replaceAll(',', '.'));
    if (math != null &&
        has(['احسب', 'كام', 'يساوي', '+', '-', '*', '/', '×', '÷', 'x'])) {
      final a = double.parse(math.group(1)!);
      final b = double.parse(math.group(3)!);
      final op = math.group(2)!;
      double? r;
      if (op == '+') r = a + b;
      if (op == '-') r = a - b;
      if (op == '*' || op == 'x' || op == '×') r = a * b;
      if ((op == '/' || op == '÷') && b != 0) r = a / b;
      if (r != null) {
        final shown =
            r == r.roundToDouble() ? '${r.toInt()}' : r.toStringAsFixed(2);
        return '🧮 النتيجة: $shown\nعايز تحسب حاجة تانية؟';
      }
      return '🧮 القسمة على صفر ملهاش نتيجة يا بطل 😄';
    }
    if (has([
      'السلام',
      'سلام عليكم',
      'هاي',
      'هلا',
      'اهلا',
      'أهلا',
      'صباح',
      'مساء',
      'ازيك',
      'إزيك',
      'عامل ايه',
      'عامل إيه'
    ])) {
      return 'أهلاً$hi 👋 نورّت NXL! أقدر أساعدك في إيه النهارده؟ جرّب تسألني عن العملات، الألعاب، أو حتى قولي «نكتة» 😄';
    }
    if (has(['نكتة', 'ضحكني', 'ههه'])) {
      const jokes = [
        'مرة واحد راح للدكتور قاله: كل ما أشرب شاي عيني توجعني… قاله: طب جرّب تشيل المعلقة من الكوباية الأول 😂',
        'مرة سمكة دخلت في حيطة… قالتلها: آسفة، مكنتش شايفة 😂',
        'واحد اشترى موبايل جديد، سألوه: إيه أحلى حاجة فيه؟ قال: إنه بيقفل بسرعة لما أمي تناديني 😂',
      ];
      return jokes[Random().nextInt(jokes.length)];
    }
    if (has(['عملات', 'نقاط', 'محفظة', 'اكسب', 'أكسب', 'مستوى', 'شارات'])) {
      return '🪙 العملات بتزيد لما تتفاعل: أول منشور في اليوم +10، و3 تفاعلات +8، ومشاركة رابط الصراحة +7، وسلسلة الدخول اليومي ليها مكافأة كمان 🔥\nكل 50 عملة بتطلع مستوى جديد. شوف محفظتك من قسم «المحفظة» عشان تتابع مهامك وشاراتك وترتيبك في لوحة الأساطير 🏆';
    }
    if (has([
      'لعبة',
      'العاب',
      'ألعاب',
      'العب',
      'ألعب',
      'اكس',
      'إكس',
      'ثعبان',
      'ذاكرة'
    ])) {
      return '🎮 في صالة الألعاب 4 ألعاب: إكس-أو ضد الكمبيوتر ❌⭕، الذاكرة 🧠، الثعبان 🐍، والبرق ⚡\nأفضل نتائجك بتتحفظ على جهازك. أنصحك تبدأ بالبرق لو عايز تحدي سريع!';
    }
    if (has(['حب', 'توافق', 'عقد', 'جواز', 'زواج'])) {
      return '💖 في قسم «الحب والتوافق» تقدر تحسب نسبة التوافق بين اسمين وتطلع بطاقة حب، وكمان تبعت عقد جواز إلكتروني لحد على NXL باليوزر بتاعه 💍';
    }
    if (has(['حزين', 'زعلان', 'تعبان', 'مخنوق', 'وحيد', 'اكتئاب', 'ضايق'])) {
      return 'أنا حاسس بيك$hi 🤍 الأيام التقيلة بتعدي، صدقني. خد نفس عميق، اشرب حاجة بتحبها، وكلم حد قريب منك. ولو عايز تغيّر مودك، جرّب جولة برق ⚡ أو اكتب منشور وفضفض — مجتمع NXL هيسمعك.';
    }
    if (has(['شكرا', 'شكراً', 'تسلم', 'حبيبي'])) {
      return 'العفو$hi ❤️ أنا موجود دايماً لو احتجت أي حاجة.';
    }
    if (has(['مين انت', 'إنت مين', 'انت مين', 'اسمك'])) {
      return 'أنا مساعد NXL الذكي 🤖 صاحبك جوه التطبيق: أجاوبك، أحسبلك، وأدلك على كل أقسام NXL.';
    }
    if (has(['الساعة', 'الوقت', 'التاريخ', 'النهارده ايه', 'النهاردة'])) {
      final now = DateTime.now();
      final h = now.hour % 12 == 0 ? 12 : now.hour % 12;
      return '🕐 الساعة دلوقتي $h:${now.minute.toString().padLeft(2, '0')} ${now.hour >= 12 ? 'مساءً' : 'صباحاً'}، والتاريخ ${now.day}/${now.month}/${now.year}.';
    }
    if (has(['ذاكر', 'مذاكرة', 'دراسة', 'امتحان', 'تركيز'])) {
      return '📚 جرّب تقنية التركيز: 25 دقيقة مذاكرة و5 دقايق راحة، وكرر. هتلاقي مؤقت تركيز وعادات يومية في قسم «العادات والتركيز» يساعدوك تثبت على الخطة 💪';
    }
    if (has(['باي', 'مع السلامة', 'سلام'])) {
      return 'مع السلامة$hi 👋 هستناك ترجع تاني!';
    }
    if (has(['نصيحة', 'حكمة', 'حفزني', 'تشجيع'])) {
      const tips = [
        '🌱 متستناش اللحظة المثالية، ابدأ صغير وكمل كل يوم — الاستمرارية بتغلب الحماس المؤقت.',
        '🔥 اللي بيفرق بين الناس مش الموهبة، دي الأيام اللي كملوا فيها وهم مش حاسين برغبة.',
        '✨ ركز على خطوة واحدة النهاردة، وبكرة خطوة تانية… كده بتتبني الحاجات الكبيرة.',
      ];
      return tips[Random().nextInt(tips.length)];
    }
    return 'فهمتك$hi 🤔 أنا شغال دلوقتي بالوضع المحلي، فقدراتي محدودة شوية. جرّب تسألني عن: العملات والمستوى 🪙، الألعاب 🎮، التوافق 💖، حسابات 🧮، أو قولي «نكتة» 😄';
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            OfflineBanner(online: widget.online),
            _title('مساعد NXL 🤖',
                _usedGemini ? 'متصل بـ Gemini ✨' : 'اسأل أو ابحث بذكاء'),
          ]),
        ),
        Expanded(
          child: ListView.builder(
            controller: _scroll,
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
            itemCount: _msgs.length + (_thinking ? 1 : 0),
            itemBuilder: (_, i) {
              if (i >= _msgs.length) {
                return const Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: Text('✨ جاري التفكير…', style: _muted),
                  ),
                );
              }
              final m = _msgs[i];
              return Align(
                alignment: m.mine
                    ? AlignmentDirectional.centerEnd
                    : AlignmentDirectional.centerStart,
                child: Container(
                  constraints: BoxConstraints(
                      maxWidth: MediaQuery.of(context).size.width * 0.8),
                  margin: const EdgeInsets.symmetric(vertical: 4),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 15, vertical: 11),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(20),
                    gradient: m.mine
                        ? const LinearGradient(colors: [kPink, kOrange])
                        : null,
                    color: m.mine ? null : Colors.white.withValues(alpha: 0.09),
                    border:
                        Border.all(color: Colors.white.withValues(alpha: 0.16)),
                  ),
                  child: Text(m.text,
                      style: const TextStyle(
                          color: Colors.white, fontSize: 14.5, height: 1.6)),
                ),
              );
            },
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(children: [
            for (final chip in [
              'إزاي أكسب عملات؟ 🪙',
              'قولي نكتة 😂',
              'احسب 15×4 🧮',
              'حفزني 🔥',
            ]) ...[
              ActionChip(
                label: Text(chip),
                labelStyle:
                    const TextStyle(color: Colors.white, fontSize: 12.5),
                backgroundColor: Colors.white.withValues(alpha: 0.09),
                side: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
                onPressed: () => _send(chip),
              ),
              const SizedBox(width: 8),
            ],
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 118),
          child: Row(children: [
            Expanded(child: _field(_input, 'اكتب سؤالك…')),
            const SizedBox(width: 9),
            DecoratedBox(
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(colors: [kPink, kOrange]),
              ),
              child: IconButton(
                onPressed: _thinking ? null : () => _send(),
                icon: const Icon(Icons.send_rounded, color: Colors.white),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}

// ===========================================================================
// 5) Settings: name/status/note, blocked list, verification, sign out
// ===========================================================================

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({
    super.key,
    required this.api,
    this.profile = const {},
    this.online = true,
    this.onSignOut,
  });
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;

  /// Parent shell callback (it owns session state). When null, the screen
  /// falls back to api.signOut() itself.
  final VoidCallback? onSignOut;
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _nickname = TextEditingController();
  final _statusMood = TextEditingController();
  final _note = TextEditingController();
  final _reason = TextEditingController();
  Map<String, dynamic> _me = {};
  bool _saving = false;
  bool _verifying = false;
  String _verifyStatus = '';

  static const _moods = [
    '🟢 متاح الآن',
    '🔥 في قمة النشاط',
    '🎧 بسمع مزيكا',
    '📚 بذاكر',
    '😴 نايم شوية',
    '💼 مشغول',
    '❤️ في حالة حب',
    '🎮 بلعب',
  ];

  @override
  void initState() {
    super.initState();
    _me = Map.of(widget.profile);
    _fill();
    _load();
  }

  @override
  void dispose() {
    for (final c in [_nickname, _statusMood, _note, _reason]) {
      c.dispose();
    }
    super.dispose();
  }

  void _fill() {
    _nickname.text = _s(_me['nickname']);
    _statusMood.text =
        _s(_me['statusMood']).isEmpty ? '🟢 متاح الآن' : _s(_me['statusMood']);
    final rawNote = _me['note'];
    _note.text = rawNote is Map ? _s(rawNote['text']) : _s(rawNote);
    _verifyStatus = _s(_me['verificationRequestStatus']);
  }

  Future<void> _load() async {
    try {
      final fresh = await widget.api.myProfile();
      if (fresh != null && fresh.isNotEmpty && mounted) {
        setState(() {
          _me = fresh;
          _fill();
        });
      }
    } catch (_) {}
    if (widget.api.uid != null) {
      try {
        final req = await widget.api
            .getCached('verification_requests/${widget.api.uid}');
        if (req is Map && mounted) {
          setState(() => _verifyStatus = _s(req['status']));
        }
      } catch (_) {}
    }
  }

  Future<void> _save() async {
    final api = widget.api;
    if (api.uid == null) {
      _snack(context, '⚠️ سجّل دخول الأول');
      return;
    }
    final nickname = _nickname.text.trim();
    if (nickname.length < 2 || nickname.length > 24) {
      _snack(context, '⚠️ اللقب من 2 إلى 24 حرفاً');
      return;
    }
    setState(() => _saving = true);
    try {
      // Web shape: note = {text, timestamp, music?}; null deletes it.
      final noteText = _note.text.trim();
      final oldNote = _me['note'];
      final noteValue = noteText.isEmpty
          ? null
          : <String, dynamic>{
              'text': noteText,
              'timestamp': DateTime.now().millisecondsSinceEpoch,
              if (oldNote is Map && oldNote['music'] != null)
                'music': oldNote['music'],
            };
      await api.patch('users/${api.uid}', {
        'nickname': nickname,
        'statusMood': _statusMood.text.trim(),
        'note': noteValue,
      });
      _me = {
        ..._me,
        'nickname': nickname,
        'statusMood': _statusMood.text.trim(),
        'note': noteValue,
      };
      if (mounted) _snack(context, '✅ اتحفظت إعداداتك');
    } catch (_) {
      if (mounted)
        _snack(context, '⚠️ معرفناش نحفظ — اتأكد من النت وحاول تاني');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _unblock(String targetUid) async {
    final api = widget.api;
    if (api.uid == null) return;
    try {
      await api.delete('users/${api.uid}/blockedUsers/$targetUid');
      setState(() {
        final blocked = Map<String, dynamic>.from(
            (_me['blockedUsers'] as Map?)?.cast<String, dynamic>() ?? {});
        blocked.remove(targetUid);
        _me = {..._me, 'blockedUsers': blocked};
      });
      if (mounted) _snack(context, '✅ تم فك الحظر');
    } catch (_) {
      if (mounted) _snack(context, '⚠️ حصلت مشكلة — حاول تاني');
    }
  }

  Future<void> _requestVerification() async {
    final api = widget.api;
    if (api.uid == null) {
      _snack(context, '⚠️ سجّل دخول الأول');
      return;
    }
    final reason = _reason.text.trim();
    if (reason.length < 4) {
      _snack(context, '⚠️ اكتب سبباً واضحاً لطلب التوثيق (4 أحرف على الأقل)');
      return;
    }
    setState(() => _verifying = true);
    try {
      // Same shape + pending guard as the web verification flow.
      try {
        final existing = await api.get('verification_requests/${api.uid}');
        if (existing is Map && _s(existing['status']) == 'pending') {
          if (mounted) _snack(context, '⏳ لديك طلب توثيق قيد المراجعة بالفعل');
          return;
        }
      } catch (_) {}
      await api.put('verification_requests/${api.uid}', {
        'uid': api.uid,
        'nickname': _s(_me['nickname']),
        'username': _s(_me['username']),
        'reason': reason,
        'status': 'pending',
        'submittedAt': DateTime.now().millisecondsSinceEpoch,
      });
      try {
        await api.patch(
            'users/${api.uid}', {'verificationRequestStatus': 'pending'});
      } catch (_) {}
      _reason.clear();
      if (mounted) {
        setState(() => _verifyStatus = 'pending');
        _snack(context, '📩 تم إرسال طلب التوثيق للمراجعة بنجاح');
      }
    } catch (_) {
      if (mounted) _snack(context, '⚠️ معرفناش نبعت الطلب — حاول تاني');
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  Future<void> _deleteAccount() async {
    final password = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          backgroundColor: const Color(0xFF1B1226),
          title: const Text('حذف الحساب نهائياً؟', style: _white),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            const Text(
                'هيتمسح حسابك وبروفايلك نهائياً ومش هتقدر ترجعه. اكتب كلمة السر للتأكيد:',
                style: _muted),
            const SizedBox(height: 12),
            TextField(
              controller: password,
              obscureText: true,
              style: _white,
              decoration: _dec('كلمة السر', Icons.lock_outline),
            ),
          ]),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('إلغاء')),
            TextButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('حذف نهائي',
                    style: TextStyle(color: Colors.redAccent))),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.deleteAccount(password.text);
      if (widget.onSignOut != null) {
        widget.onSignOut!();
      } else if (mounted) {
        _snack(context, 'تم حذف حسابك');
      }
    } catch (e) {
      if (mounted) {
        _snack(
            context,
            '$e'.contains('INVALID') || '$e'.contains('PASSWORD')
                ? '⚠️ كلمة السر غلط، الحساب لم يُحذف'
                : '⚠️ معرفناش نحذف الحساب — اتأكد من النت وحاول تاني');
      }
    }
  }

  Future<void> _signOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          backgroundColor: const Color(0xFF1B1226),
          title: const Text('تسجيل الخروج؟', style: _white),
          content: const Text('هتحتاج تسجّل دخول تاني عشان ترجع لحسابك.',
              style: _muted),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('إلغاء')),
            TextButton(
                onPressed: () => Navigator.pop(ctx, true),
                child: const Text('خروج',
                    style: TextStyle(color: Color(0xFFFB7185)))),
          ],
        ),
      ),
    );
    if (ok != true) return;
    if (widget.onSignOut != null) {
      widget.onSignOut!();
    } else {
      await widget.api.signOut();
      if (mounted) _snack(context, '👋 تم تسجيل الخروج');
    }
  }

  @override
  Widget build(BuildContext context) {
    final blockedRaw = _me['blockedUsers'];
    final blocked = blockedRaw is Map
        ? blockedRaw.cast<String, dynamic>()
        : <String, dynamic>{};
    return _page([
      OfflineBanner(online: widget.online),
      _title('الإعدادات ⚙️', 'عدّل حسابك وخصوصيتك'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            Avatar(
                url: _s(_me['avatarUrl']), name: _s(_me['nickname']), size: 52),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        _s(_me['nickname']).isEmpty
                            ? 'مستخدم NXL'
                            : _s(_me['nickname']),
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                            fontWeight: FontWeight.w900)),
                    if (_s(_me['username']).isNotEmpty)
                      Text('@${_me['username']}',
                          style: _muted, textDirection: TextDirection.ltr),
                    if (_b(_me['isVerified']))
                      const Text('✅ حساب موثّق',
                          style: TextStyle(
                              color: Color(0xFF4ADE80), fontSize: 12.5)),
                  ]),
            ),
          ]),
          const SizedBox(height: 16),
          _field(_nickname, 'الاسم / اللقب', icon: Icons.person_rounded),
          const SizedBox(height: 11),
          _field(_statusMood, 'الحالة / المود', icon: Icons.mood_rounded),
          const SizedBox(height: 9),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final mood in _moods)
              ActionChip(
                label: Text(mood),
                labelStyle: const TextStyle(color: Colors.white, fontSize: 12),
                backgroundColor: Colors.white.withValues(alpha: 0.08),
                side: BorderSide(color: Colors.white.withValues(alpha: 0.18)),
                onPressed: () => setState(() => _statusMood.text = mood),
              ),
          ]),
          const SizedBox(height: 11),
          _field(_note, 'النوت بتاعتك (بتظهر للناس)',
              icon: Icons.sticky_note_2_rounded),
          const SizedBox(height: 15),
          _gradBtn(_saving ? '⏳ جاري الحفظ…' : '💾 حفظ التعديلات',
              _saving ? null : _save),
        ]),
      ),
      _section('🚫 المحظورين'),
      if (blocked.isEmpty)
        _empty('مفيش حد محظور عندك — قلبك كبير 🤍')
      else
        Glass(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Column(children: [
            for (final entry in blocked.entries) ...[
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 9),
                child: Row(children: [
                  Avatar(name: _s(entry.value), size: 38),
                  const SizedBox(width: 10),
                  Expanded(
                      child: Text(
                          _s(entry.value).isEmpty ? 'مستخدم' : _s(entry.value),
                          style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700))),
                  _ghostBtn('فك الحظر', () => _unblock(entry.key)),
                ]),
              ),
              if (entry.key != blocked.keys.last)
                const Divider(color: Colors.white10, height: 1),
            ],
          ]),
        ),
      _section('✅ طلب توثيق الحساب'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (_b(_me['isVerified']))
            const Text('🎉 حسابك موثّق بالفعل على NXL',
                style: TextStyle(
                    color: Color(0xFF4ADE80), fontWeight: FontWeight.w800))
          else if (_verifyStatus == 'pending')
            const Text('⏳ طلب التوثيق بتاعك قيد المراجعة — هنبلغك بالنتيجة',
                style: TextStyle(
                    color: Color(0xFFFFC46B), fontWeight: FontWeight.w800))
          else ...[
            const Text('اكتب سبب طلب التوثيق والإدارة هتراجعه:', style: _muted),
            const SizedBox(height: 11),
            _field(_reason, 'سبب طلب التوثيق…',
                icon: Icons.verified_rounded, maxLines: 2),
            const SizedBox(height: 13),
            _gradBtn(_verifying ? '⏳ جاري الإرسال…' : '📩 إرسال طلب التوثيق',
                _verifying ? null : _requestVerification),
          ],
        ]),
      ),
      const SizedBox(height: 22),
      OutlinedButton.icon(
        onPressed: _deleteAccount,
        icon: const Icon(Icons.delete_forever_rounded),
        label: const Text('حذف الحساب نهائياً',
            style: TextStyle(fontWeight: FontWeight.w800)),
        style: OutlinedButton.styleFrom(
          foregroundColor: Colors.redAccent,
          side: const BorderSide(color: Colors.redAccent),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
          padding: const EdgeInsets.symmetric(vertical: 14),
        ),
      ),
      const SizedBox(height: 12),
      OutlinedButton.icon(
        onPressed: _signOut,
        icon: const Icon(Icons.logout_rounded),
        label: const Text('تسجيل الخروج',
            style: TextStyle(fontWeight: FontWeight.w800)),
        style: OutlinedButton.styleFrom(
          foregroundColor: const Color(0xFFFB7185),
          side: const BorderSide(color: Color(0xFFFB7185)),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
          padding: const EdgeInsets.symmetric(vertical: 14),
        ),
      ),
    ]);
  }
}

// ===========================================================================
// 6) Habits + focus timer + countdown (fully local, SharedPreferences)
// ===========================================================================

class HabitsFocusScreen extends StatefulWidget {
  const HabitsFocusScreen(
      {super.key,
      required this.api,
      this.profile = const {},
      this.online = true});
  final NxlApi api;
  final Map<String, dynamic> profile;
  final bool online;
  @override
  State<HabitsFocusScreen> createState() => _HabitsFocusScreenState();
}

class _HabitsFocusScreenState extends State<HabitsFocusScreen> {
  final _habitInput = TextEditingController();
  final _eventInput = TextEditingController();
  List<Map<String, dynamic>> _habits = [];

  // Focus timer
  Timer? _focusTimer;
  int _focusTotal = 25 * 60;
  int _focusLeft = 25 * 60;
  bool _focusing = false;
  int _sessions = 0;

  // Countdown
  Timer? _tick;
  DateTime? _eventAt;
  String _eventTitle = '';

  SharedPreferences get _prefs => widget.api.prefs;

  @override
  void initState() {
    super.initState();
    _loadLocal();
    _tick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted && _eventAt != null) setState(() {});
    });
  }

  @override
  void dispose() {
    _focusTimer?.cancel();
    _tick?.cancel();
    _habitInput.dispose();
    _eventInput.dispose();
    super.dispose();
  }

  void _loadLocal() {
    try {
      final raw = _prefs.getString('tools_habits');
      if (raw != null) {
        final decoded = jsonDecode(raw);
        if (decoded is List) {
          _habits = decoded
              .whereType<Map>()
              .map((e) => e.cast<String, dynamic>())
              .toList();
        }
      }
    } catch (_) {
      _habits = [];
    }
    _sessions = _prefs.getInt('tools_focus_sessions') ?? 0;
    _eventTitle = _prefs.getString('tools_countdown_title') ?? '';
    _eventInput.text = _eventTitle;
    final ms = _prefs.getInt('tools_countdown_ms');
    if (ms != null) _eventAt = DateTime.fromMillisecondsSinceEpoch(ms);
  }

  Future<void> _saveHabits() async {
    try {
      await _prefs.setString('tools_habits', jsonEncode(_habits));
    } catch (_) {}
  }

  void _addHabit() {
    final name = _habitInput.text.trim();
    if (name.isEmpty) return;
    setState(() {
      _habits.add({
        'id': '${DateTime.now().millisecondsSinceEpoch}',
        'name': name,
        'doneDate': '',
        'lastDone': '',
        'streak': 0,
      });
      _habitInput.clear();
    });
    _saveHabits();
  }

  void _toggleHabit(Map<String, dynamic> h) {
    final today = _todayKey();
    final yesterday =
        _todayKey(DateTime.now().subtract(const Duration(days: 1)));
    setState(() {
      if (_s(h['doneDate']) == today) {
        h['doneDate'] = '';
        h['streak'] = max(0, _i(h['streak']) - 1);
      } else {
        h['streak'] = _s(h['lastDone']) == yesterday ? _i(h['streak']) + 1 : 1;
        h['doneDate'] = today;
        h['lastDone'] = today;
        HapticFeedback.mediumImpact();
      }
    });
    _saveHabits();
  }

  void _setFocusMinutes(int minutes) {
    _focusTimer?.cancel();
    setState(() {
      _focusTotal = minutes * 60;
      _focusLeft = _focusTotal;
      _focusing = false;
    });
  }

  void _toggleFocus() {
    if (_focusLeft <= 0) _focusLeft = _focusTotal;
    setState(() => _focusing = !_focusing);
    _focusTimer?.cancel();
    if (!_focusing) return;
    _focusTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _focusLeft--);
      if (_focusLeft <= 0) {
        _focusTimer?.cancel();
        _sessions++;
        _prefs.setInt('tools_focus_sessions', _sessions);
        HapticFeedback.heavyImpact();
        setState(() {
          _focusing = false;
          _focusLeft = _focusTotal;
        });
        _snack(context, '🎉 خلصت جلسة تركيز! خد بريك 5 دقايق');
      }
    });
  }

  String _mmss(int seconds) =>
      '${(seconds ~/ 60).toString().padLeft(2, '0')}:${(seconds % 60).toString().padLeft(2, '0')}';

  Future<void> _pickCountdown() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now.add(const Duration(days: 1)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 3650)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
        context: context, initialTime: const TimeOfDay(hour: 20, minute: 0));
    if (!mounted) return;
    final at = DateTime(
        date.year, date.month, date.day, time?.hour ?? 0, time?.minute ?? 0);
    setState(() {
      _eventAt = at;
      _eventTitle = _eventInput.text.trim();
    });
    await _prefs.setInt('tools_countdown_ms', at.millisecondsSinceEpoch);
    await _prefs.setString('tools_countdown_title', _eventTitle);
  }

  Future<void> _clearCountdown() async {
    setState(() {
      _eventAt = null;
      _eventTitle = '';
      _eventInput.clear();
    });
    await _prefs.remove('tools_countdown_ms');
    await _prefs.remove('tools_countdown_title');
  }

  Widget _habitTile(Map<String, dynamic> h) {
    return Column(children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 7),
        child: Row(
          children: [
            GestureDetector(
              onTap: () => _toggleHabit(h),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: _s(h['doneDate']) == _todayKey()
                      ? const LinearGradient(colors: [kPink, kOrange])
                      : null,
                  color: _s(h['doneDate']) == _todayKey()
                      ? null
                      : Colors.white.withValues(alpha: 0.08),
                  border:
                      Border.all(color: Colors.white.withValues(alpha: 0.3)),
                ),
                child: _s(h['doneDate']) == _todayKey()
                    ? const Icon(Icons.check_rounded,
                        color: Colors.white, size: 20)
                    : null,
              ),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Text(_s(h['name']),
                  style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      decoration: _s(h['doneDate']) == _todayKey()
                          ? TextDecoration.lineThrough
                          : null)),
            ),
            if (_i(h['streak']) > 0)
              Text('🔥 ${_i(h['streak'])}',
                  style: const TextStyle(
                      color: Color(0xFFFFC46B), fontWeight: FontWeight.w900)),
            IconButton(
              onPressed: () {
                setState(() => _habits.remove(h));
                _saveHabits();
              },
              icon: const Icon(Icons.delete_outline_rounded,
                  color: Colors.white38, size: 20),
            ),
          ],
        ),
      ),
      if (h != _habits.last) const Divider(color: Colors.white10, height: 1),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final doneToday =
        _habits.where((h) => _s(h['doneDate']) == _todayKey()).length;
    final focusProgress =
        _focusTotal == 0 ? 0.0 : 1 - (_focusLeft / _focusTotal);
    return _page([
      OfflineBanner(online: widget.online),
      _title('العادات والتركيز 🌱', 'خطوات صغيرة كل يوم بتعمل فرق كبير'),
      _section('✅ عاداتي اليومية ($doneToday/${_habits.length})'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child: Column(children: [
          Row(children: [
            Expanded(
                child: _field(_habitInput, 'عادة جديدة… مثال: أشرب مية 💧')),
            const SizedBox(width: 9),
            DecoratedBox(
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(colors: [kPink, kOrange]),
              ),
              child: IconButton(
                onPressed: _addHabit,
                icon: const Icon(Icons.add_rounded, color: Colors.white),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          if (_habits.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 14),
              child: Text('لسه مفيش عادات — ضيف أول عادة وابدأ سلسلتك 🔥',
                  style: _muted, textAlign: TextAlign.center),
            )
          else
            for (final h in _habits) _habitTile(h),
        ]),
      ),
      _section('🎯 مؤقت التركيز'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(20),
        child: Column(children: [
          Stack(alignment: Alignment.center, children: [
            SizedBox(
              width: 168,
              height: 168,
              child: CircularProgressIndicator(
                value: focusProgress.clamp(0, 1),
                strokeWidth: 11,
                backgroundColor: Colors.white.withValues(alpha: 0.1),
                valueColor: const AlwaysStoppedAnimation(kPink),
              ),
            ),
            Column(children: [
              Text(_mmss(_focusLeft),
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 40,
                      fontWeight: FontWeight.w900)),
              Text(_focusing ? 'ركّز… إنت قدها 💪' : 'جاهز تبدأ؟',
                  style: _muted),
            ]),
          ]),
          const SizedBox(height: 16),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            for (final m in [15, 25, 45]) ...[
              ActionChip(
                label: Text('$m دقيقة'),
                labelStyle: TextStyle(
                    color: Colors.white,
                    fontWeight: _focusTotal == m * 60
                        ? FontWeight.w900
                        : FontWeight.w500),
                backgroundColor: _focusTotal == m * 60
                    ? kPink.withValues(alpha: 0.45)
                    : Colors.white.withValues(alpha: 0.08),
                side: BorderSide(color: Colors.white.withValues(alpha: 0.2)),
                onPressed: () => _setFocusMinutes(m),
              ),
              const SizedBox(width: 8),
            ],
          ]),
          const SizedBox(height: 14),
          Row(children: [
            Expanded(
                child: _gradBtn(_focusing ? '⏸️ إيقاف مؤقت' : '▶️ ابدأ التركيز',
                    _toggleFocus)),
            const SizedBox(width: 10),
            _ghostBtn('تصفير', () => _setFocusMinutes(_focusTotal ~/ 60)),
          ]),
          const SizedBox(height: 10),
          Text('🏆 جلسات تركيز مكتملة: $_sessions', style: _muted),
        ]),
      ),
      _section('⏱️ عد تنازلي لمناسبة'),
      Glass(
        radius: 28,
        padding: const EdgeInsets.all(18),
        child:
            Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          _field(_eventInput, 'اسم المناسبة… مثال: عيد ميلادي 🎂',
              icon: Icons.celebration_rounded),
          const SizedBox(height: 12),
          if (_eventAt != null) _countdownView(),
          Row(children: [
            Expanded(
                child: _gradBtn(
                    _eventAt == null
                        ? '📅 اختار التاريخ والوقت'
                        : '📅 غيّر الموعد',
                    _pickCountdown)),
            if (_eventAt != null) ...[
              const SizedBox(width: 10),
              _ghostBtn('مسح', _clearCountdown),
            ],
          ]),
        ]),
      ),
    ]);
  }

  Widget _countdownView() {
    final diff = _eventAt!.difference(DateTime.now());
    if (diff.isNegative) {
      return const Padding(
        padding: EdgeInsets.only(bottom: 14),
        child: Text('🎉 الموعد وصل! كل سنة وانت طيب',
            textAlign: TextAlign.center,
            style: TextStyle(
                color: Color(0xFFFFC46B),
                fontSize: 17,
                fontWeight: FontWeight.w900)),
      );
    }
    final units = <(int, String)>[
      (diff.inDays, 'يوم'),
      (diff.inHours % 24, 'ساعة'),
      (diff.inMinutes % 60, 'دقيقة'),
      (diff.inSeconds % 60, 'ثانية'),
    ];
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(children: [
        if (_eventTitle.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Text('🎉 $_eventTitle',
                style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16.5,
                    fontWeight: FontWeight.w900)),
          ),
        Directionality(
          textDirection: TextDirection.ltr,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              for (final (value, label) in units.reversed)
                Column(children: [
                  Container(
                    width: 62,
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      color: Colors.black.withValues(alpha: 0.4),
                      border: Border.all(color: kPink.withValues(alpha: 0.5)),
                    ),
                    child: Text('$value',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            color: Colors.white,
                            fontSize: 23,
                            fontWeight: FontWeight.w900)),
                  ),
                  const SizedBox(height: 5),
                  Text(label, style: _muted),
                ]),
            ],
          ),
        ),
      ]),
    );
  }
}
