# BugBust store icons

`main/` is the current icon (painted art with the corners filled in so the stores can apply their own rounding).

| File | Where it goes |
|---|---|
| `main/ios-app-store-1024.png` | App Store Connect / Xcode app icon (1024×1024, no transparency; Apple rounds the corners) |
| `main/google-play-512.png` | Google Play Console → Store listing → App icon |
| `main/android-adaptive-background-432.png` + `main/android-adaptive-foreground-432.png` | Android Studio → Image Asset (adaptive icon). The art is all on the background layer, sized so launchers' circle/squircle crops keep the bugs in view; the foreground is intentionally empty. |
| `main/source-1254.png` | Full-resolution master |

The game itself uses `/icons` (192, 512, maskable 512, Apple touch 180, favicon).

`alt-concepts/` holds the earlier vector icon directions, in case you want them for marketing or a seasonal icon.
