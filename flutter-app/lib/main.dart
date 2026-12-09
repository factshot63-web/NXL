import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const String kAppUrl = 'https://factshot63-web.github.io/NXL/Nxl.html';

/// Hosts that must stay inside the app (the app itself + its backends).
bool _isInternalHost(String host) {
  const internal = <String>[
    'factshot63-web.github.io',
    'firebaseio.com',
    'firebaseapp.com',
    'googleapis.com',
    'gstatic.com',
    'cloudinary.com',
    'res.cloudinary.com',
    'api.cloudinary.com',
    'accounts.google.com',
  ];
  return internal.any((h) => host == h || host.endsWith('.$h'));
}

final FlutterLocalNotificationsPlugin _localNotifications =
    FlutterLocalNotificationsPlugin();
int _notificationId = 0;

Future<void> _initLocalNotifications() async {
  const settings = InitializationSettings(
    android: AndroidInitializationSettings('@mipmap/ic_launcher'),
  );
  await _localNotifications.initialize(settings: settings);
  final android = _localNotifications
      .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
  await android?.createNotificationChannel(
    const AndroidNotificationChannel(
      'nxl_messages',
      'رسائل وتنبيهات NXL',
      description: 'إشعارات الرسائل والتنبيهات في NXL',
      importance: Importance.high,
    ),
  );
}

Future<void> showNxlNotification(String title, String body) async {
  const details = NotificationDetails(
    android: AndroidNotificationDetails(
      'nxl_messages',
      'رسائل وتنبيهات NXL',
      channelDescription: 'إشعارات الرسائل والتنبيهات في NXL',
      importance: Importance.high,
      priority: Priority.high,
      icon: '@mipmap/ic_launcher',
    ),
  );
  await _localNotifications.show(
    id: _notificationId++,
    title: title.isEmpty ? 'NXL' : title,
    body: body,
    notificationDetails: details,
  );
}

@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
  } catch (_) {
    return;
  }
  await _initLocalNotifications();
  final n = message.notification;
  await showNxlNotification(
    n?.title ?? message.data['title']?.toString() ?? 'NXL',
    n?.body ?? message.data['body']?.toString() ?? '',
  );
}

/// FCM scaffold: works as soon as android/app/google-services.json is added
/// (from Firebase Console). The google-services Gradle plugin is already
/// wired conditionally in android/app/build.gradle.kts. Without that file
/// this quietly does nothing and the app runs normally.
Future<void> _initFirebaseMessaging() async {
  try {
    await Firebase.initializeApp();
  } catch (_) {
    return;
  }
  try {
    FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission(alert: true, badge: true, sound: true);
    FirebaseMessaging.onMessage.listen((message) {
      final n = message.notification;
      showNxlNotification(
        n?.title ?? message.data['title']?.toString() ?? 'NXL',
        n?.body ?? message.data['body']?.toString() ?? '',
      );
    });
    messaging.onRegistered.listen((_) {});
    await messaging.register();
  } catch (_) {}
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await _initLocalNotifications();
  final android = _localNotifications
      .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
  await android?.requestNotificationsPermission();
  await _initFirebaseMessaging();
  await SystemChrome.setPreferredOrientations(
    const [DeviceOrientation.portraitUp, DeviceOrientation.portraitDown],
  );
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  runApp(const NxlApp());
}

class NxlApp extends StatelessWidget {
  const NxlApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NXL',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: Colors.black,
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFFF2E88),
          secondary: Color(0xFFFF7A18),
          surface: Colors.black,
        ),
        useMaterial3: true,
      ),
      home: const NxlWebPage(),
    );
  }
}

class NxlWebPage extends StatefulWidget {
  const NxlWebPage({super.key});

  @override
  State<NxlWebPage> createState() => _NxlWebPageState();
}

class _NxlWebPageState extends State<NxlWebPage> {
  late final WebViewController _controller;
  bool _loading = true;
  bool _loadFailed = false;
  int _progress = 0;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController(
      onPermissionRequest: (request) async {
        // Camera / microphone requested by the web app (e.g. voice, media).
        await request.grant();
      },
    )
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel(
        'NXLNotifyChannel',
        onMessageReceived: (message) {
          try {
            final data = jsonDecode(message.message);
            if (data is Map) {
              showNxlNotification(
                data['title']?.toString() ?? 'NXL',
                data['body']?.toString() ?? '',
              );
              return;
            }
          } catch (_) {}
          showNxlNotification('NXL', message.message);
        },
      )
      ..setBackgroundColor(Colors.black)
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) {
            if (mounted) setState(() => _progress = p);
          },
          onPageStarted: (_) {
            if (mounted) {
              setState(() {
                _loading = true;
                _loadFailed = false;
              });
            }
          },
          onPageFinished: (_) {
            _controller.runJavaScript(
              "window.NXLNotify = function(title, body) {"
              "  try { NXLNotifyChannel.postMessage(JSON.stringify({title: title, body: body})); } catch(e) {}"
              "};",
            );
            if (mounted) {
              setState(() {
                _loading = false;
                _progress = 100;
              });
            }
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame ?? false) {
              if (mounted) {
                setState(() {
                  _loading = false;
                  _loadFailed = true;
                });
              }
            }
          },
          onNavigationRequest: (request) async {
            final uri = Uri.tryParse(request.url);
            if (uri == null) return NavigationDecision.prevent;
            if (uri.scheme == 'http' || uri.scheme == 'https') {
              if (_isInternalHost(uri.host)) {
                return NavigationDecision.navigate;
              }
              // External links open in the system browser / target app.
              await launchUrl(uri, mode: LaunchMode.externalApplication);
              return NavigationDecision.prevent;
            }
            // tel:, mailto:, whatsapp:, intent:, etc.
            await launchUrl(uri, mode: LaunchMode.externalApplication);
            return NavigationDecision.prevent;
          },
        ),
      );

    final platform = _controller.platform;
    if (platform is AndroidWebViewController) {
      // Inline video playback (reels) without forcing fullscreen player.
      platform.setMediaPlaybackRequiresUserGesture(false);
      // File uploads from <input type="file"> (reels / photos).
      platform.setOnShowFileSelector((params) async {
        final accept = params.acceptTypes.join(',').toLowerCase();
        FileType type = FileType.any;
        if (accept.contains('video')) {
          type = FileType.video;
        } else if (accept.contains('image')) {
          type = FileType.image;
        } else if (accept.contains('audio')) {
          type = FileType.audio;
        }
        final result = await FilePicker.platform.pickFiles(
          allowMultiple: params.mode == FileSelectorMode.openMultiple,
          type: type,
        );
        if (result == null) return <String>[];
        return result.files
            .where((f) => f.path != null)
            .map((f) => Uri.file(f.path!).toString())
            .toList();
      });
    }

    _controller.loadRequest(Uri.parse(kAppUrl));
  }

  Future<void> _handleBack() async {
    if (await _controller.canGoBack()) {
      await _controller.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _handleBack();
      },
      child: Scaffold(
        backgroundColor: Colors.black,
        body: Stack(
          children: [
            Positioned.fill(child: WebViewWidget(controller: _controller)),
            if (_loading && !_loadFailed)
              Positioned.fill(
                child: ColoredBox(
                  color: Colors.black,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(28),
                        child: Image.asset(
                          'assets/icon.png',
                          width: 120,
                          height: 120,
                          fit: BoxFit.cover,
                        ),
                      ),
                      const SizedBox(height: 20),
                      const Text(
                        'NXL',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 34,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 4,
                        ),
                      ),
                      const SizedBox(height: 24),
                      SizedBox(
                        width: 140,
                        child: LinearProgressIndicator(
                          value: _progress > 0 ? _progress / 100 : null,
                          color: const Color(0xFFFF2E88),
                          backgroundColor: Colors.white12,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            if (_loadFailed)
              Positioned.fill(
                child: ColoredBox(
                  color: Colors.black,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(28),
                        child: Image.asset(
                          'assets/icon.png',
                          width: 100,
                          height: 100,
                          fit: BoxFit.cover,
                        ),
                      ),
                      const SizedBox(height: 20),
                      const Text(
                        'مفيش اتصال بالإنترنت',
                        style: TextStyle(color: Colors.white, fontSize: 20),
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'اتأكد من النت وحاول تاني',
                        style: TextStyle(color: Colors.white60, fontSize: 15),
                      ),
                      const SizedBox(height: 24),
                      FilledButton(
                        onPressed: () {
                          setState(() {
                            _loadFailed = false;
                            _loading = true;
                          });
                          _controller.loadRequest(Uri.parse(kAppUrl));
                        },
                        child: const Text('حاول تاني'),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
