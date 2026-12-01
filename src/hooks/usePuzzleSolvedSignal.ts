import { useEffect } from 'react';
import { postToShell } from '../utils/nativePlatform';

/**
 * Tells the App Clip that a puzzle was solved, so it can offer the full app (ClipBridge.swift).
 * The Mac app ignores it; elsewhere it does nothing.
 *
 * @param isSolved - Whether the puzzle on screen is solved.
 */
export const usePuzzleSolvedSignal = (isSolved: boolean) => {
  useEffect(() => {
    if (isSolved) {
      postToShell({ type: 'puzzleSolved' });
    }
  }, [isSolved]);
};
