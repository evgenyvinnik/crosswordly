# Game Center

The iOS and Mac apps sign in to Game Center at launch and report progress worked out from the
solved puzzles (`src/utils/gameCenter.ts`; native halves `ios/App/App/GameCenterPlugin.swift` and
`macos/Crosswordly/WebBridge.swift`). Progress made before Game Center, or while signed out, is
reported on the next launch. The menu has a Game Center item in the apps.

Set these up in App Store Connect → Crosswordly → Game Center, then add them to the version.
Artwork (1024 × 1024) is in `resources/game-center` (`node scripts/generateGameCenterAssets.mjs`).

| Identifier                      | Title                   | Description                          | Points |
| ------------------------------- | ----------------------- | ------------------------------------ | ------ |
| `crosswordly.tutorial`          | First Steps             | Finish all three tutorial levels.    | 5      |
| `crosswordly.solved_1`          | First Fit               | Solve your first puzzle.             | 10     |
| `crosswordly.solved_10`         | Getting the Hang of It  | Solve 10 puzzles.                    | 20     |
| `crosswordly.solved_25`         | Word Wrangler           | Solve 25 puzzles.                    | 30     |
| `crosswordly.solved_50`         | Grid Guru               | Solve 50 puzzles.                    | 50     |
| `crosswordly.solved_all`        | Every Word in Its Place | Solve all 84 puzzles.                | 100    |
| `crosswordly.shelf_two_words`   | Two's Company           | Solve every 2-word puzzle.           | 20     |
| `crosswordly.shelf_three_words` | Three's a Crowd         | Solve every 3-word puzzle.           | 25     |
| `crosswordly.shelf_four_words`  | Four Corners            | Solve every 4-word puzzle.           | 30     |
| `crosswordly.shelf_five_words`  | High Five               | Solve every 5-word puzzle.           | 35     |
| `crosswordly.shelf_six_words`   | Sixth Sense             | Solve every 6-word puzzle.           | 40     |
| `crosswordly.shelf_seven_words` | Seventh Heaven          | Solve every 7-word puzzle.           | 45     |
| `crosswordly.shelf_eight_words` | Figure Eight            | Solve every 8-word puzzle.           | 50     |
| `crosswordly.shared`            | Pass It On              | Share a solved puzzle with a friend. | 10     |

Leaderboard: `crosswordly.puzzles_solved`, "Puzzles Solved", classic, all time, integer, best score,
high to low, suffix "solved" (artwork `leaderboard.puzzles_solved.png`).

All of the above exist in App Store Connect (set up Dec 1, 2026, English U.S. only), not hidden and
not repeatable. Each achievement's pre-earned description is the one in the table; the earned
description is its past tense ("You solved 10 puzzles."). They are still "Prepare for Submission":
tick Game Center on the 1.1 version page and add the leaderboard and all 14 achievements there, so
they go to review with that build. Achievements can't be deleted once they are live.

Both apps carry the `com.apple.developer.game-center` entitlement, so they need development
signing with your team (not ad-hoc) to run.
