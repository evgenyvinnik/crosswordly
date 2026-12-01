# App Store listing

Text for App Store Connect, field by field. Copy each block as it is: the App Store shows plain
text, so the `•` bullets and capitalised headings in the description are deliberate.

The listing is English only. The menus are translated into 12 languages, but every puzzle uses
English words, so a translated listing would need to say so.

## App Information

| Field              | Value                                           |
| ------------------ | ----------------------------------------------- |
| Name               | Crosswordly                                     |
| Primary language   | English (U.S.)                                  |
| Bundle ID          | `ca.crosswordly.app`                            |
| SKU                | `crosswordly-ios`                               |
| Primary category   | Games, with the subcategories Word and Puzzle   |
| Secondary category | None (Education also fits, for the definitions) |
| Content rights     | See "Content rights" below                      |
| Age rating         | 4+ (answer None or No to every question)        |
| Price              | Free, in every country                          |

### Subtitle (30 characters max)

```text
Fit the Words, Fill the Grid
```

Alternative: `Crossword-Style Word Puzzles`

## Version 1.1

### What's New (4,000 characters max)

```text
• Crosswordly is now on the Mac too: the same puzzles in a native window, with full keyboard controls, full screen and trackpad haptics.
• Short screens, such as the iPhone SE, now fit the whole puzzle: the board shrinks slightly so every word in the bank stays on screen.
• Layout updates for the newest iPhone displays.
```

For the macOS version, use the first line only, rephrased as "Crosswordly is now on the Mac: …".

Everything below (promotional text, description, keywords) is unchanged from 1.0, except that the
"Made for iPhone and iPad" line becomes "Made for iPhone, iPad and Mac" once the Mac app is live.

## Version 1.0

### Promotional text (170 characters max, can be changed without review)

```text
87 hand-built word puzzles. Find the words that fit together where the letters meet, and learn what each one means. No ads, no account, fully offline.
```

### Description (4,000 characters max)

```text
Every word has its place. Crosswordly turns the crossword inside out: instead of clues, you get the words, and your job is to work out where they go.

Each puzzle gives you a bank of 16 five-letter words, but only a few of them fit together. Place a word in a row or column and it stays only if its letters match every word it crosses. Find the words that fit, place them where the letters meet, and the grid clicks into place.

HOW TO PLAY
• Tap a word, then tap a row or column to place it. Or press and hold a word to drag it.
• Where two words cross, they share a letter.
• A word that clashes bounces back and shows which letters don't match.
• Fill every slot to solve the puzzle.

WHAT'S INSIDE
• 87 hand-built puzzles, from 2-word warm-ups to tricky 8-word grids
• A quick tutorial that teaches the rules in a minute
• Puzzles in all kinds of shapes, on grids up to 11 squares wide
• The definition of every word you place, so each solve teaches you something
• Statistics for each puzzle size

SHARE THE CHALLENGE
Solved a puzzle? Crosswordly turns your grid into a classic crossword, with definitions as the clues, and sends it to a friend as a link. They can solve it in any web browser, no app needed. You can also save a picture of your finished grid.

PLAY YOUR WAY
• Fully offline: play on a plane, on the subway, anywhere
• No ads, no in-app purchases, no account
• No data collected; your progress stays on your device
• Made for iPhone and iPad; on iPad it works in any orientation, in Split View and in Stage Manager
• Haptic feedback as words snap into place
• Screen reader labels and full keyboard controls
• Menus in 12 languages: English, Spanish, French, German, Portuguese, Russian, Chinese, Japanese, Korean, Hindi, Arabic and Hebrew

All puzzles use English words.
```

### Keywords (100 characters max, commas, no spaces)

```text
crossword,criss,cross,puzzle,brain,logic,vocabulary,offline,teaser,deduction,mini,word,casual
```

The name and subtitle are indexed already, so their words (fit, words, fill, grid) are left out.
"crossword" stays in because search may not find it inside "Crosswordly". Don't add other games'
names: guideline 2.3.7 rejects listings that use them.

### URLs and copyright

| Field              | Value                                 |
| ------------------ | ------------------------------------- |
| Support URL        | `https://crosswordly.ca/support.html` |
| Marketing URL      | `https://crosswordly.ca`              |
| Privacy policy URL | `https://crosswordly.ca/privacy.html` |
| Copyright          | `2026 Evgeny Vinnik`                  |

### Screenshots

| Display              | Folder                                             |
| -------------------- | -------------------------------------------------- |
| 6.9" iPhone          | `resources/app-store/screenshots/iphone-6.9`       |
| 13" iPad             | `resources/app-store/screenshots/ipad-13`          |
| iPhone Duo, outer    | `resources/app-store/screenshots/iphone-duo-outer` |
| iPhone Duo, inner    | `resources/app-store/screenshots/iphone-duo-inner` |
| Mac (macOS platform) | `resources/app-store/screenshots/mac`              |

The iPhone Duo sets are only required for builds made with the iOS 27.1 SDK, from April 2027.

Upload them in file-name order; the App Store scales them down for smaller devices.

### Creative assets (iOS 27 and iPadOS 27 and later)

Optional artwork for the product page header and the search results, which App Store Connect calls
creative assets. Upload them under the app's **Asset Library** (or the version page's creative
assets section). They are reviewed on their own, against the latest version, so they can go in
without a new build.

| File                                                          | Use                              | Size        | Art safe area             |
| ------------------------------------------------------------- | -------------------------------- | ----------- | ------------------------- |
| `resources/app-store/creative-assets/universal-5244x2950.png` | Header and search results (16:9) | 5244 × 2950 | 1402 × 962 at (1921, 660) |
| `resources/app-store/creative-assets/header-3840x1646.png`    | Product page header only (21:9)  | 3840 × 1646 | 1646 × 661 at (1097, 493) |
| `resources/app-store/creative-assets/search-3840x2560.png`    | Search results only (3:2)        | 3840 × 2560 | 2168 × 1030 at (836, 765) |

Upload the universal asset and tick "Use header asset in search results", or upload the header and
search assets separately. All three show the same scene: a board from the game (GUESS and RHYME
across, GAMER, ENTRY and SOLVE down) with ENTRY being dropped into place, the word bank either
side and loose tiles around it. The board stays inside each placement's art safe area. There is no
text, so nothing needs translating, and no alpha channel, which App Store Connect rejects.
Regenerate them with `node scripts/generateCreativeAssets.mjs` (add `--guides=<dir>` for copies
with the safe area outlined).

### App Review Information

Sign-in required: **No**. Fill in your name, phone number and email.

Notes (4,000 characters max):

```text
Crosswordly is a single-player word puzzle game. No account or sign-in is needed, and it is fully playable offline: all puzzles, fonts and assets are bundled in the app, and progress is stored only on the device.

How to play: tap a word in the word bank, then tap a highlighted row or column on the grid to place it, or press and hold a word to drag it. Crossing words must share the same letter. The first level is a guided tutorial; to solve it, place START in the across slot and GAMER in the down slot.

Native features: haptic feedback when words are selected, placed or rejected; the iOS share sheet for sharing a puzzle link or saving an image of the solved grid; and layouts made for iPhone and iPad, including every iPad orientation, Split View and Stage Manager.

The app collects no data and has no ads, in-app purchases or analytics.
```

### Reply to Guideline 2.1 (Information Needed), rejection of 1.0 (2)

On Nov 30, 2026 App Review rejected 1.0 (2) under Guideline 2.1, Information Needed, and asked
for a screen recording plus five answers in the Notes field. Replace the Notes above with the block
below, attach the recording (App Review Information → Attachment, or a link in the notes), then
Resubmit to App Review. Done on Dec 1, 2026: the notes below are saved, the recording is attached
(`crosswordly-1.0-simulator.mov`, made in the iOS Simulator from the 1.0 (2) code; the local copy is in
`build/review/`, not in git) and 1.0 (2) was resubmitted (Waiting for Review). App Store Connect hides
"Reply to App Review" once a submission is resubmitted, so no separate reply was sent. If App Review
asks again for a physical-device recording, record one on an iPhone and attach it the same way.

The recording must be made on a physical device on the latest iOS, start at launch, and show the
usual flow. Record with Control Center → Screen Recording on an iPhone (about 1–2 minutes): launch,
the tutorial, the level list, a puzzle solved by tapping and by dragging (including a word that
bounces back), the completion dialog with Share and Download, Statistics, and the About screen.

```text
Crosswordly is a single-player word puzzle game. No account or sign-in is needed.

1. Screen recording: attached. It was recorded in the iOS Simulator (iPhone 17 Pro, iOS 26.2) with build 1.0 (2), and it starts on the Home Screen with the app launch. It shows the tutorial (including a word that does not fit and bounces back), placing words by tapping and by dragging, the completion screen with Download and Share, the level list, a first puzzle with its word definitions, Statistics and the About screen with the WordNet notice. The app has no account registration, login, user-generated content or paid content, so there are no such flows to show.

2. Purpose and audience: a relaxing word puzzle for teens and adults who enjoy crosswords and building their vocabulary. Instead of clues, each puzzle gives a bank of 16 five-letter words, and the player works out which of them fit together where the letters cross. Every placed word shows its definition, so each solve teaches new words.

3. How to use it: open the app. The first level is a guided tutorial: place START in the across slot and GAMER in the down slot. The level list opens next; tap any puzzle. Tap a word in the word bank, then tap a highlighted row or column to place it, or press and hold a word to drag it. A word that does not fit bounces back. Fill every slot to solve the puzzle. No login, setup or sample files are needed.

4. External services: none. All puzzles, definitions, fonts and images are bundled in the app, it works fully offline and it makes no network requests. There are no ads, analytics, accounts, payments or AI services. Share uses the system share sheet, and the privacy policy and support links open in Safari.

5. Regional differences: none. The app works the same in every region. The menus are translated into 12 languages; all puzzles use English words.

6. Third-party material: the word definitions include material from WordNet 3.0 by Princeton University, used under the WordNet license, which allows use and distribution with its copyright notice. The notice is shown in the app's About screen. The puzzles and artwork are original.
```

## App Privacy

Choose **"No, we do not collect data from this app"**, which gives the **Data Not Collected**
label. Analytics are switched off in the app, the fonts are bundled, and the game makes no network
requests while you play.

## Content rights

App Store Connect asks whether the app contains, shows or accesses third-party content. The
puzzle words and their definitions in `src/words/words.ts` are the only candidate, and the repo
doesn't record where the definitions came from.

- If you wrote them, or adapted them yourself: answer **No**.
- If they came from a dictionary such as WordNet: answer **Yes**, then confirm you have the
  rights. WordNet's licence allows this as long as its copyright notice is included, for example
  on the About screen.

## macOS platform

The Mac app shares this record (same bundle ID, universal purchase); see [MAC.md](../../MAC.md).
Add the macOS platform in App Store Connect, then fill its version page:

- **Screenshots:** `resources/app-store/screenshots/mac` (2880 × 1800).
- **Description, keywords, URLs, promotional text:** as for iOS, with "Made for iPhone, iPad and
  Mac; on the Mac it runs in a resizable window and full screen, with keyboard controls" in place of
  the iPhone and iPad line.
- **App Review notes:** as for iOS, plus: "On the Mac, Crosswordly is the same game in a native
  window. Share opens the macOS share menu and Download opens a Save dialog. The app is sandboxed;
  the outgoing network entitlement is only there because WebKit's own processes need it, and the
  game makes no network requests."
- **Category, age rating, privacy:** shared with iOS (Games → Word, 4+, Data Not Collected).
