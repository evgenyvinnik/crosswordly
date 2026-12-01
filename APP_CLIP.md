# App Clip and Universal Links

**Universal Links.** Shared puzzle links (`https://crosswordly.ca/#/crossword/…`) open in the iOS
app when it is installed: `applinks:crosswordly.ca` in `ios/App/App/App.entitlements`, matched on
the `#` part by `public/.well-known/apple-app-site-association`, routed by
`installGameLinkHandler` (`src/utils/nativePlatform.ts`). The deploy workflow packages the Pages
artifact itself because `actions/upload-pages-artifact` drops dot folders. After deploying, check
`https://app-site-association.cdn-apple.com/a/v1/crosswordly.ca`.

**App Clip** (`ios/App/AppClip`, bundle ID `ca.crosswordly.app.Clip`, embedded in the app). The
game without installing, opened from a shared link or the App Store. It is a plain web view (no
Capacitor) on the app's `public` folder, reusing `macos/Crosswordly/BundledAssetsSchemeHandler.swift`.
It opens the linked puzzle and offers the full app (SKOverlay) after a solve. No Game Center.

To ship it:

1. Keep its `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` equal to the app's.
2. Archive the App scheme as usual; automatic signing registers the clip's App ID and the
   Associated Domains, App Clip and Game Center capabilities.
3. App Store Connect → the version → App Clip: add the default experience (header image
   3000 × 2000, subtitle, action "Play"), and an advanced experience for `https://crosswordly.ca/`.
4. Optionally add `<meta name="apple-itunes-app" content="app-id=6840477042, app-clip-bundle-id=ca.crosswordly.app.Clip">`
   to `index.html` for Safari's banner once the app is live.

Test in the simulator with `SIMCTL_CHILD__XCAppClipURL=https://crosswordly.ca/#/crossword/<code> xcrun simctl launch booted ca.crosswordly.app.Clip`.
