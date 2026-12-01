/**
 * Game Center in the iOS and Mac apps: sign-in at launch, achievements and the "Puzzles Solved"
 * leaderboard, all worked out from the solved puzzles the progress store already keeps, so players
 * get credit for puzzles solved before Game Center was added or while signed out. The native
 * halves are ios/App/App/GameCenterPlugin.swift and macos/Crosswordly/WebBridge.swift; the
 * achievements and the leaderboard are set up in App Store Connect from GAME_CENTER.md, with the
 * identifiers below.
 */
import { registerPlugin } from '@capacitor/core';
import { useProgressStore } from '../state/useProgressStore';
import { type AchievementProgress, isIosApp, isMacApp, postToShell } from './nativePlatform';

type GameCenterPlugin = {
  authenticate(): Promise<{ authenticated: boolean }>;
  reportAchievements(options: { achievements: AchievementProgress[] }): Promise<void>;
  submitScore(options: { leaderboardId: string; score: number }): Promise<void>;
  showDashboard(): Promise<void>;
};

const GameCenter = registerPlugin<GameCenterPlugin>('GameCenter');

/** True where Game Center exists: the iOS app and the Mac app. */
export const isGameCenterAvailable = isIosApp || isMacApp;

/** Leaderboard: how many puzzles the player has solved (the tutorial levels do not count). */
export const LEADERBOARD_PUZZLES_SOLVED = 'crosswordly.puzzles_solved';

/** Achievement identifiers, as entered in App Store Connect. */
export const ACHIEVEMENTS = {
  tutorial: 'crosswordly.tutorial',
  solved1: 'crosswordly.solved_1',
  solved10: 'crosswordly.solved_10',
  solved25: 'crosswordly.solved_25',
  solved50: 'crosswordly.solved_50',
  solvedAll: 'crosswordly.solved_all',
  shared: 'crosswordly.shared',
} as const;

/** One achievement per shelf of the level list: solve every 2-word puzzle, and so on. */
export const shelfAchievementId = (shelfKey: string) =>
  `crosswordly.shelf_${shelfKey.replace(/-/g, '_')}`;

type Shelf = { key: string; levels: { id: string }[] };

/**
 * Works out every achievement's progress and the leaderboard score from the solved puzzles.
 *
 * @param completedLevelIds - Solved levels, the tutorial's included.
 * @param shelves - The level list's shelves (`LEVEL_CONFIGS`).
 */
export const getGameCenterProgress = (completedLevelIds: string[], shelves: Shelf[]) => {
  const solved = new Set(completedLevelIds);
  const tutorial = shelves.find((shelf) => shelf.key === 'tutorial')?.levels ?? [];
  const puzzleShelves = shelves.filter((shelf) => shelf.key !== 'tutorial');
  const puzzles = puzzleShelves.flatMap((shelf) => shelf.levels);
  const solvedCount = puzzles.filter((level) => solved.has(level.id)).length;
  const toward = (count: number, target: number) =>
    target > 0 ? Math.min(100, (count / target) * 100) : 0;

  const achievements: AchievementProgress[] = [
    {
      id: ACHIEVEMENTS.tutorial,
      percent: toward(tutorial.filter((level) => solved.has(level.id)).length, tutorial.length),
    },
    { id: ACHIEVEMENTS.solved1, percent: toward(solvedCount, 1) },
    { id: ACHIEVEMENTS.solved10, percent: toward(solvedCount, 10) },
    { id: ACHIEVEMENTS.solved25, percent: toward(solvedCount, 25) },
    { id: ACHIEVEMENTS.solved50, percent: toward(solvedCount, 50) },
    { id: ACHIEVEMENTS.solvedAll, percent: toward(solvedCount, puzzles.length) },
    ...puzzleShelves.map((shelf) => ({
      id: shelfAchievementId(shelf.key),
      percent: toward(
        shelf.levels.filter((level) => solved.has(level.id)).length,
        shelf.levels.length,
      ),
    })),
  ];

  return { achievements: achievements.filter((item) => item.percent > 0), score: solvedCount };
};

const report = (achievements: AchievementProgress[], score?: number) => {
  if (postToShell({ type: 'gameCenter', action: 'reportAchievements', achievements })) {
    if (score !== undefined) {
      postToShell({
        type: 'gameCenter',
        action: 'submitScore',
        leaderboardId: LEADERBOARD_PUZZLES_SOLVED,
        score,
      });
    }
    return;
  }
  // Game Center is a bonus: a failed report is tried again with the next solve or launch
  GameCenter.reportAchievements({ achievements }).catch(() => undefined);
  if (score !== undefined) {
    GameCenter.submitScore({ leaderboardId: LEADERBOARD_PUZZLES_SOLVED, score }).catch(
      () => undefined,
    );
  }
};

let isSignedIn = false;
const signInListeners = new Set<() => void>();

const setSignedIn = (value: boolean) => {
  if (value !== isSignedIn) {
    isSignedIn = value;
    signInListeners.forEach((listener) => listener());
  }
};

/** For `useSyncExternalStore`: whether the player is signed in to Game Center. */
export const getGameCenterSignedIn = () => isSignedIn;

/** For `useSyncExternalStore`: calls `listener` when Game Center sign-in changes. */
export const subscribeGameCenterSignIn = (listener: () => void) => {
  signInListeners.add(listener);
  return () => {
    signInListeners.delete(listener);
  };
};

/** Event the Mac app dispatches on `window` once Game Center sign-in finishes (WebBridge.swift). */
const MAC_SIGN_IN_EVENT = 'crosswordly:gamecenter';

const sync = async (completedLevelIds: string[]) => {
  // The level data is its own chunk; Game Center only needs it once signed in
  const { LEVEL_CONFIGS } = await import('../components/levels/levelConfigs');
  const { achievements, score } = getGameCenterProgress(completedLevelIds, LEVEL_CONFIGS);
  report(achievements, score > 0 ? score : undefined);
};

/**
 * Signs in to Game Center at launch, as Apple recommends, then reports progress now and after
 * every solve. Does nothing on the web, on Android and in the App Clip.
 */
export const startGameCenter = async () => {
  if (!isGameCenterAvailable) {
    return;
  }
  if (isMacApp) {
    // The Mac app signs in, then sends whatever was reported while it was signing in
    window.addEventListener(MAC_SIGN_IN_EVENT, (event) => {
      setSignedIn((event as CustomEvent<{ authenticated: boolean }>).detail.authenticated);
    });
    postToShell({ type: 'gameCenter', action: 'authenticate' });
  } else {
    const { authenticated } = await GameCenter.authenticate().catch(() => ({
      authenticated: false,
    }));
    setSignedIn(authenticated);
    if (!authenticated) {
      return;
    }
  }
  void sync(useProgressStore.getState().completedLevelIds);
  useProgressStore.subscribe((state, previous) => {
    if (state.completedLevelIds !== previous.completedLevelIds) {
      void sync(state.completedLevelIds);
    }
  });
};

/** Awards the achievement for sharing a puzzle. */
export const reportPuzzleShared = () => {
  if (isGameCenterAvailable) {
    report([{ id: ACHIEVEMENTS.shared, percent: 100 }]);
  }
};

/** Opens the Game Center dashboard: achievements, leaderboards and friends. */
export const showGameCenter = () => {
  if (!postToShell({ type: 'gameCenter', action: 'showDashboard' })) {
    GameCenter.showDashboard().catch(() => undefined);
  }
};
