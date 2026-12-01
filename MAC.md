# Crosswordly for Mac

The Mac app plays the same web game as the website and the [iOS](IOS.md) and [Android](ANDROID.md)
apps, from a copy of the web build bundled in the app. Capacitor has no macOS platform and its
iOS frameworks have no Mac Catalyst slice, so the Mac app is a small native AppKit shell around a
`WKWebView` instead, in its own Xcode project: `macos/Crosswordly.xcodeproj`.

It uses the iOS app's bundle ID, `ca.crosswordly.app`, so it is the same App Store Connect record
with a macOS platform added (universal purchase): one listing, one price, and anyone who has the
iOS app sees it as already purchased on the Mac.

## How it works

| File                                                 | What it does                                                                                                                  |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `macos/Crosswordly/AppDelegate.swift`                | The window (1280 × 860, at least 480 × 640, size remembered), the menu bar, light appearance                                  |
| `macos/Crosswordly/GameViewController.swift`         | The web view; external links open in the default browser; the page reloads if its process crashes                             |
| `macos/Crosswordly/BundledAssetsSchemeHandler.swift` | Serves `Contents/Resources/public` at `crosswordly://app/`, so ES modules and localStorage work as on `capacitor://localhost` |
| `macos/Crosswordly/WebBridge.swift`                  | The `crosswordly` message handler: share menu, Save dialog, trackpad haptics                                                  |

The game detects the Mac app by that message handler (`isMacApp` in `src/utils/nativePlatform.ts`)
and then behaves like the other apps:

| Area                | Website                      | Mac app                                                                |
| ------------------- | ---------------------------- | ---------------------------------------------------------------------- |
| Assets              | Served from crosswordly.ca   | Bundled in the app, so it works offline                                |
| "Share" button      | Copies the link to clipboard | Opens the macOS share menu at the pointer, with "Copy Link" at the top |
| "Download" button   | Downloads a PNG              | Opens a Save dialog for the PNG                                        |
| Shared puzzle links | Current page origin          | Always `https://crosswordly.ca/#/crossword/…`                          |
| Google Analytics    | On when configured           | Always off (privacy label "Data Not Collected")                        |
| Haptics             | None                         | Force Touch trackpads tap back on select, place and solve              |
| Game Center         | None                         | Signs in at launch; achievements, leaderboard (see GAME_CENTER.md)     |
| Layout              | Any                          | Same responsive layout: word bank beside the board from 1024 pt wide   |

The menu bar has the standard App, File, Edit, View (Enter Full Screen), Window and Help menus.
Help opens the support page and the privacy policy. Closing the window quits the app, so there is
never a running app without a window. Menu titles are English only; the game itself follows the
Mac's language like the website.

### Sandbox

App Store apps must be sandboxed (`macos/Crosswordly/Crosswordly.entitlements`):

- `com.apple.developer.game-center`, for Game Center. Because of it the app needs development
  signing with your team to run, even locally (`mac:run` takes the team from `APPLE_TEAM_ID`).
- `com.apple.security.app-sandbox`
- `com.apple.security.files.user-selected.read-write`, for the Save dialog
- `com.apple.security.network.client`. The game makes no network requests, but without this
  WebKit's own web content process crashes as it starts inside the sandbox and the window stays
  blank. It does not change the privacy label.

## Commands

```bash
npm run build:mac   # type-check, build the web app, copy it into macos/Crosswordly/public
npm run mac:open    # open the Xcode project
APPLE_TEAM_ID=<team> npm run mac:run   # build:mac, then a signed Debug app, opened
```

Run `npm run build:mac` after every web change before running or archiving: Xcode only packages
what was last copied into `macos/Crosswordly/public` (ignored by git).

The icon is generated from `resources/app-icon.svg` into the standard macOS shape (rounded square
with a margin and a shadow): `node scripts/generateMacAssets.mjs`.

## Project settings

| Setting         | Value                                                         |
| --------------- | ------------------------------------------------------------- |
| Bundle ID       | `ca.crosswordly.app` (same as iOS)                            |
| Version / build | 1.1 (1)                                                       |
| Minimum macOS   | 13.0                                                          |
| Architectures   | Apple silicon and Intel (universal)                           |
| Category        | Word Games (`LSApplicationCategoryType`)                      |
| Signing         | Automatic; pick your team in Xcode or pass `DEVELOPMENT_TEAM` |

## Publishing checklist

1. **Add the macOS platform.** App Store Connect → Crosswordly → the "+" next to the platform
   list → macOS. It takes the iOS app's name, bundle ID and App Privacy answers.
2. **Turn off "iPhone and iPad Apps on Apple Silicon Macs"** (Pricing and Availability) once the
   Mac app is live, so Macs get the Mac app rather than the iPad app.
3. **Screenshots.** One of the 16:10 sizes is required; the set in
   `resources/app-store/screenshots/mac` is 2880 × 1800. They come from WebKit captures of the
   same build (`node scripts/captureWebScreenshots.mjs mac`, then
   `node scripts/generateAppStoreScreenshots.mjs mac`).
4. **Text.** The description, keywords and URLs are shared with iOS; see the Mac notes in
   `resources/app-store/listing.md`.
5. **Archive and upload.**

   ```bash
   npm run build:mac
   ```

   Then in Xcode (`npm run mac:open`) choose Product → Archive → Distribute App → App Store
   Connect, or from the command line:

   ```bash
   xcodebuild -project macos/Crosswordly.xcodeproj -scheme Crosswordly -configuration Release -archivePath build/release/Crosswordly-macOS.xcarchive DEVELOPMENT_TEAM=<team> -allowProvisioningUpdates archive
   ```

   Bump the build number for every upload.

6. **Submit for review** with the same notes as iOS, adding that the Mac app is the same game in a
   native window, fully playable offline.

## Testing

- Play a level end to end with the mouse and with the keyboard.
- Share: the menu opens at the pointer; "Copy Link" puts a `https://crosswordly.ca/#/crossword/…`
  link on the clipboard.
- Download: the Save dialog writes a PNG of the solved grid.
- Quit and reopen: progress, statistics and the window size are kept.
- Resize the window below 640 pt wide: the phone layout takes over.
- Help → Crosswordly Support and the About dialog's privacy link open in the default browser.
