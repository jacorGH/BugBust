# BugBust store icons

Three directions. **B · Bust Burst** is the one wired into the game (`/icons`). It reads best at small sizes.
To switch, copy the files from another folder into `/icons` (`icon-512.png`, `icon-192.png`, `apple-touch-icon.png`) and its `source.svg` to `/icons/icon.svg`. For the maskable icon, ask me to re-export it for that direction.

| File | Where it goes |
|---|---|
| `ios-app-store-1024.png` | App Store Connect / Xcode app icon (1024×1024, no transparency; Apple rounds the corners) |
| `google-play-512.png` | Google Play Console → Store listing → App icon (512×512) |
| `android-adaptive-foreground-432.png` + `android-adaptive-background-432.png` | Android Studio Image Asset (adaptive icon layers) when wrapping with Capacitor |
| `source.svg` | Vector source, edit or re-export at any size |

`BugBust-icon-concepts.png` shows all three at real home-screen sizes with iOS and Android masks.
