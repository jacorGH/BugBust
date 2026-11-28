# Invite links that open the app

Today a BugBust invite is a normal web link to your GitHub Pages site, e.g.

    https://yourname.github.io/bugbust/?join=ABCD&m=versus&from=Jacob

Tapping it in Messages opens the game in Safari/Chrome with the room already filled in. After launch, the **same link** opens the installed app instead (iOS Universal Links / Android App Links). People without the app still land on the web version, which shows a **Get the App** button.

## Before you submit to the stores
1. In `js/net.js`, fill in `NET_CONFIG.siteUrl` (your Pages URL), plus `appStoreUrl` and `playStoreUrl` once the listings exist. `siteUrl` matters because invites sent from inside the app need a real web address.
2. These two files must live at the **root of your domain** in a `.well-known/` folder:
   - `https://yourdomain/.well-known/apple-app-site-association` (no file extension)
   - `https://yourdomain/.well-known/assetlinks.json`

   A project site (`yourname.github.io/bugbust`) can't serve the root. Use one of these instead:
   - a free **`yourname.github.io` user-site repo** that holds just the `.well-known` folder, or
   - a **custom domain** (e.g. bugbust.app) pointed at the repo.

   Add an empty file named `.nojekyll` at that site's root, or GitHub Pages will skip the `.well-known` folder.
3. Edit the templates here:
   - **apple-app-site-association:** replace `TEAMID` with your Apple Developer Team ID and use your real bundle ID.
   - **assetlinks.json:** set your package name and the SHA-256 fingerprint from Play Console → App integrity → App signing.
4. In the Capacitor projects:
   - **iOS:** Xcode → Signing & Capabilities → **Associated Domains** → `applinks:yourdomain`.
   - **Android:** add an intent filter with `android:autoVerify="true"` for `https://yourdomain` in `AndroidManifest.xml`.
   - Install `@capacitor/app`. The game already listens for `appUrlOpen` and joins the room automatically (see the bottom of `js/versus.js`).

Web players and app players can play each other. Same rooms, same code.
