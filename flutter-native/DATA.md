# بنية بيانات NXL في Firebase (من Nxl.html)

مشروع: mohamed-fc163 — Auth (إيميل/كلمة سر) + Realtime Database.

- `users/{uid}`: nickname, username, avatarUrl, privateGender, isVerified,
  verifiedTitle, points (عملات), statusMood, themeAccent1/2, isOnline, note,
  blockedUsers, dailyQuests, ownedCosmetics
  - `users/{uid}/chats/{targetUid}`: targetUid, targetNickname, targetUsername,
    targetAvatarUrl, lastMessage, lastSenderUid, lastMessageAt/timestamp,
    lastMessageRead, pinned, archived
- `usernames/{username}` -> uid ; `user_auth_lookup/{...}`
- `posts/{pushId}`: userId, nickname, username, avatarUrl, isVerified, text,
  moodTag, bgStyle, poll, music, imageUrl (base64 أو رابط), timestamp,
  likes/{uid}:true, reactions/{uid}, comments/{pushId}
- `reels/{pushId}`: userId, nickname, username, avatarUrl, isVerified,
  videoUrl (Cloudinary mmwnaryk), caption, category, views,
  likes/{uid}:true, comments/{pushId}, timestamp
- `private_chats/{chatId}/{pushId}`: senderId, senderName, text, imageUrl,
  audioUrl, audioDuration, delivered, readBy/{uid}:true, reactions/{uid},
  replyTo, timestamp. chatId = uidA_uidB مرتبين أبجدياً.
- `stories/{id}`, `chats_meta/{chatId}`, `chats_typing/{chatId}/{uid}`,
  `chats_presence/{chatId}/{uid}`, `confessions`, `activities`,
  `profile_follows/{uid}/followers|following`, `coin_ledger`, وغيرها.

النسخة الأصلية بتقرأ/تكتب نفس المسارات عبر REST فتفضل متوافقة مع الويب.
