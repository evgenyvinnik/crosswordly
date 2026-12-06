import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { trackCrosswordView, trackCrosswordComplete } from '../../utils/analytics';
import CloseButton from '../icons/CloseButton';
import AppMenu from '../menu/AppMenu';
import { LEVEL_DEFINITIONS } from '../levels/levelConfigs';
import { decodePuzzleSolution } from '../../utils/puzzleEncoder';
import { GameLevel, GameLevelWord } from '../game/GameField';
import {
  CELL_SIZE_STYLE,
  LARGE_GRID_CELL_SIZE_STYLE,
  BOARD_CONTAINER_STYLE,
} from '../../styles/gameStyles';
import { useSEOMetadata } from '../../utils/seo';
import { GUESS_WORDS } from '../../words/words';
import { getCellKey } from '../../utils/gridUtils';
import DirectionCard from '../game/DirectionCard';
import { useConfettiOnComplete } from '../../hooks/useConfetti';
import { useKeyboardInput, type KeyboardInputControls } from '../../hooks/useKeyboardInput';
import { CrosswordBoard } from './CrosswordBoard';
import { CrosswordCompletionDialog } from './CrosswordCompletionDialog';
import {
  validateWordPlacement,
  getProtectedCells,
  getProtectedLetters,
  clearIncorrectWord,
} from '../../utils/crosswordValidation';

type CrosswordErrorKey =
  | 'crossword.noPuzzleData'
  | 'crossword.invalidLink'
  | 'crossword.couldNotCreate'
  | 'crossword.invalidConfig';

type CrosswordPuzzle =
  | { level: GameLevel; errorKey: null; sourceLevelId: string }
  | { level: null; errorKey: CrosswordErrorKey; sourceLevelId?: undefined };

/**
 * Builds the crossword level that a shared solution hash describes
 */
function buildCrosswordPuzzle(solutionHash: string | undefined): CrosswordPuzzle {
  if (!solutionHash) {
    return { level: null, errorKey: 'crossword.noPuzzleData' };
  }

  const solution = decodePuzzleSolution(solutionHash);
  if (!solution) {
    return { level: null, errorKey: 'crossword.invalidLink' };
  }

  // Find the base level
  let baseLevel = solution.levelId
    ? LEVEL_DEFINITIONS.find((def) => def.id === solution.levelId)
    : null;

  if (!baseLevel) {
    baseLevel = LEVEL_DEFINITIONS.find((def) => def.id === 'tutorial');
  }

  if (!baseLevel) {
    return { level: null, errorKey: 'crossword.couldNotCreate' };
  }

  // Validate word counts
  const expectedAcross = baseLevel.puzzle.words.filter((w) => w.direction === 'across').length;
  const expectedDown = baseLevel.puzzle.words.filter((w) => w.direction === 'down').length;

  if (solution.across.length !== expectedAcross || solution.down.length !== expectedDown) {
    return { level: null, errorKey: 'crossword.invalidConfig' };
  }

  // Create crossword level with clues
  const acrossWords = solution.across;
  const downWords = solution.down;

  // Sort words by clueNumber to match encoding order
  const sortByClueNumber = (words: typeof baseLevel.puzzle.words) =>
    words.sort((a, b) => {
      const aNum = a.clueNumber ?? Number.MAX_SAFE_INTEGER;
      const bNum = b.clueNumber ?? Number.MAX_SAFE_INTEGER;
      if (aNum !== bNum) return aNum - bNum;
      return a.id.toString().localeCompare(b.id.toString());
    });

  const sortedAcrossWords = sortByClueNumber(
    baseLevel.puzzle.words.filter((w) => w.direction === 'across'),
  );
  const sortedDownWords = sortByClueNumber(
    baseLevel.puzzle.words.filter((w) => w.direction === 'down'),
  );

  const customLevel: GameLevel = {
    ...baseLevel.puzzle,
    id: baseLevel.id, // Keep the original level ID for proper identification
    name: `Crossword: ${baseLevel.title}`,
    words: baseLevel.puzzle.words.map((levelWord) => {
      const sortedWords = levelWord.direction === 'across' ? sortedAcrossWords : sortedDownWords;
      const directionWords = levelWord.direction === 'across' ? acrossWords : downWords;
      const directionIndex = sortedWords.indexOf(levelWord);

      const sharedWord = directionWords[directionIndex];

      // Validate word length matches the grid position
      if (sharedWord && sharedWord.length !== levelWord.word.length) {
        console.error(
          `Word length mismatch: ${sharedWord} (${sharedWord.length}) vs ${levelWord.word} (${levelWord.word.length})`,
        );
      }

      const wordLookup = sharedWord ? sharedWord.toLowerCase() : '';
      const definition = wordLookup
        ? GUESS_WORDS[wordLookup] || `Definition for ${sharedWord}`
        : '';

      const resultWord = {
        ...levelWord,
        word: sharedWord || levelWord.word,
        clue: definition || '',
      };
      return resultWord;
    }),
    prefilledLetters: {}, // No prefilled letters in crossword mode
  };

  return { level: customLevel, errorKey: null, sourceLevelId: solution.levelId };
}

/**
 * Whether the device takes touch input, so typing needs the on-screen keyboard
 */
function hasTouchSupport() {
  if (typeof window === 'undefined') return false;

  const coarsePointerQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
  return (
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    Boolean(coarsePointerQuery?.matches)
  );
}

/**
 * Component for solving a shared crossword puzzle (typing mode)
 */
export default function CrosswordPuzzleScreen({
  onOpenSettings,
  onOpenStats,
  onOpenAbout,
}: {
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onOpenAbout: () => void;
}) {
  const { solutionHash } = useParams<{ solutionHash: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    level: puzzleLevel,
    errorKey,
    sourceLevelId,
  } = useMemo(() => buildCrosswordPuzzle(solutionHash), [solutionHash]);
  const [selectedWord, setSelectedWord] = useState<GameLevelWord | null>(null);
  const [_errorWords, setErrorWords] = useState<Set<string>>(new Set());
  const [correctWords, setCorrectWords] = useState<Set<string>>(new Set());
  const boardRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const [shouldUseMobileKeyboard] = useState(hasTouchSupport);

  useSEOMetadata(t('crossword.challenge'), t('crossword.instructions'));

  const focusMobileInput = useCallback(() => {
    if (!shouldUseMobileKeyboard) return;
    const input = mobileInputRef.current;
    if (!input) return;

    input.focus();
    if (typeof input.setSelectionRange === 'function') {
      const valueLength = input.value.length;
      input.setSelectionRange(valueLength, valueLength);
    }
  }, [shouldUseMobileKeyboard]);

  useEffect(() => {
    if (!shouldUseMobileKeyboard) return;

    if (selectedWord) {
      focusMobileInput();
    } else {
      mobileInputRef.current?.blur();
    }
  }, [selectedWord, shouldUseMobileKeyboard, focusMobileInput]);

  // Called by the keyboard hook when a word is fully typed. The hook passes in its setters because
  // this callback is declared before the hook returns them.
  const validateWord = useCallback(
    (word: GameLevelWord, letters: Record<string, string>, keyboard: KeyboardInputControls) => {
      if (!puzzleLevel) return true;

      const isCorrect = validateWordPlacement(word, letters);

      if (isCorrect) {
        // Mark word as correct
        setCorrectWords((prev) => new Set(prev).add(word.id.toString()));
      } else {
        // Mark as error and clear the word (but preserve shared letters from correct words)
        setErrorWords((prev) => new Set(prev).add(word.id.toString()));
        setTimeout(() => {
          keyboard.setTypedLetters((prev) => {
            const protectedCells = getProtectedCells(puzzleLevel, correctWords, word.id);
            const protectedLetters = getProtectedLetters(puzzleLevel, correctWords);
            return clearIncorrectWord(word, prev, protectedCells, protectedLetters);
          });
          setErrorWords((prev) => {
            const next = new Set(prev);
            next.delete(word.id.toString());
            return next;
          });
          keyboard.setCurrentLetterIndex(0);
        }, 800);
      }

      return isCorrect;
    },
    [puzzleLevel, correctWords, setCorrectWords, setErrorWords],
  );

  const { typedLetters, currentLetterIndex, setCurrentLetterIndex } = useKeyboardInput(
    selectedWord,
    puzzleLevel,
    validateWord,
  );

  // The puzzle is complete once every typed letter matches the solution
  const isComplete = useMemo(
    () =>
      puzzleLevel !== null &&
      puzzleLevel.words.every((word) => {
        for (let i = 0; i < word.word.length; i++) {
          const row = word.startRow + (word.direction === 'down' ? i : 0);
          const col = word.startCol + (word.direction === 'across' ? i : 0);
          const key = getCellKey(row, col);
          const typed = typedLetters[key];
          const expected = word.word[i];
          if (typed !== expected) return false;
        }
        return true;
      }),
    [puzzleLevel, typedLetters],
  );

  // Trigger confetti when puzzle is completed
  useConfettiOnComplete(isComplete);

  // Calculate dynamic styles based on grid size (matching GameField)
  const { cellSizeStyle, boardContainerStyle, gapStyle } = useMemo(() => {
    if (!puzzleLevel) {
      return {
        cellSizeStyle: CELL_SIZE_STYLE,
        boardContainerStyle: BOARD_CONTAINER_STYLE,
        gapStyle: 'gap-2 sm:gap-3',
      };
    }

    const maxDimension = Math.max(puzzleLevel.grid.width, puzzleLevel.grid.height);

    if (maxDimension > 7) {
      const mobilePadding = 'p-2';
      const gap = 'gap-1.5 sm:gap-2';

      return {
        cellSizeStyle: LARGE_GRID_CELL_SIZE_STYLE,
        boardContainerStyle: `grid rounded-[20px] border border-[#d3d6da] bg-white/95 ${mobilePadding} shadow-[0_24px_60px_rgba(149,157,165,0.3)] backdrop-blur sm:rounded-[32px] sm:p-4`,
        gapStyle: gap,
      };
    }

    return {
      cellSizeStyle: CELL_SIZE_STYLE,
      boardContainerStyle: BOARD_CONTAINER_STYLE,
      gapStyle: 'gap-2 sm:gap-3',
    };
  }, [puzzleLevel]);

  // Track that user viewed this shared crossword
  useEffect(() => {
    if (!puzzleLevel) return;
    trackCrosswordView(sourceLevelId || 'unknown');
  }, [puzzleLevel, sourceLevelId]);

  // Track completion
  useEffect(() => {
    if (isComplete && puzzleLevel) {
      trackCrosswordComplete(puzzleLevel.id);
    }
  }, [isComplete, puzzleLevel]);

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (!puzzleLevel) return;

      focusMobileInput();

      // Find all words that contain this cell
      const wordsAtCell = puzzleLevel.words.filter((word) => {
        for (let i = 0; i < word.word.length; i++) {
          const wordRow = word.startRow + (word.direction === 'down' ? i : 0);
          const wordCol = word.startCol + (word.direction === 'across' ? i : 0);
          if (wordRow === row && wordCol === col) {
            return true;
          }
        }
        return false;
      });

      if (wordsAtCell.length === 0) return;

      // If clicking the same cell, toggle between across and down
      if (selectedWord) {
        const isInSelectedWord = wordsAtCell.some((w) => w.id === selectedWord.id);
        if (isInSelectedWord && wordsAtCell.length > 1) {
          const currentIdx = wordsAtCell.findIndex((w) => w.id === selectedWord.id);
          const nextWord = wordsAtCell[(currentIdx + 1) % wordsAtCell.length];
          setSelectedWord(nextWord);
          setCurrentLetterIndex(0);
          return;
        }
      }

      // Select the first word at this cell
      const word = wordsAtCell[0];
      setSelectedWord(word);

      // Always start at the beginning of the word
      setCurrentLetterIndex(0);
    },
    [puzzleLevel, selectedWord, setCurrentLetterIndex, focusMobileInput],
  );

  const handleExit = () => {
    navigate('/');
  };

  const handlePlayOriginal = () => {
    navigate('/levels');
  };

  const renderActionButtons = () => (
    <div className="flex w-full items-center justify-between gap-3">
      <AppMenu
        onOpenSettings={onOpenSettings}
        onOpenStats={onOpenStats}
        onOpenAbout={onOpenAbout}
      />
      <CloseButton onClick={handleExit} ariaLabel="Return to home" />
    </div>
  );

  if (!puzzleLevel) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f5f0] px-4">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg">
          <h2 className="mb-4 text-2xl font-bold text-red-600">{t('crossword.error')}</h2>
          <p className="mb-6 text-gray-700">{t(errorKey)}</p>
          <button
            onClick={handleExit}
            className="rounded-full bg-[#1a1a1b] px-6 py-2 text-white transition hover:bg-black"
          >
            {t('crossword.returnHome')}
          </button>
        </div>
      </div>
    );
  }

  const acrossWords = puzzleLevel.words.filter((w) => w.direction === 'across');
  const downWords = puzzleLevel.words.filter((w) => w.direction === 'down');

  const acrossEntries = acrossWords.map((word) => ({
    key: word.id,
    clueNumber: word.clueNumber,
    isCompleted: true, // In crossword mode, always show clues
    description: word.clue || 'No clue available',
  }));

  const downEntries = downWords.map((word) => ({
    key: word.id,
    clueNumber: word.clueNumber,
    isCompleted: true, // In crossword mode, always show clues
    description: word.clue || 'No clue available',
  }));

  return (
    <section className="relative flex min-h-screen flex-col items-center justify-start bg-[#f6f5f0] px-1 py-safe-2 text-[#1a1a1b] sm:px-2 sm:py-safe-4">
      <div className="relative w-full max-w-5xl rounded-[20px] border border-[#e2e5ea] bg-white/95 px-2 py-4 text-center shadow-[0_24px_80px_rgba(149,157,165,0.35)] backdrop-blur sm:rounded-[32px] sm:px-3 sm:py-4">
        <div className="absolute inset-x-2 top-2 z-10 sm:inset-x-3 sm:top-3">
          <div className="mx-auto max-w-5xl">{renderActionButtons()}</div>
        </div>

        <div className="mb-4 mt-8 text-center">
          <h2 className="text-2xl font-bold text-[#1a1a1b]">{t('crossword.challenge')}</h2>
          <p className="mt-2 text-sm text-gray-600">{t('crossword.instructions')}</p>
        </div>

        <div className="mt-6 flex w-full flex-col items-center gap-3 sm:gap-3 lg:mt-4 lg:flex-row lg:items-start lg:justify-center lg:gap-4">
          <div className="order-1 relative flex w-full max-w-4xl flex-col items-center gap-3 sm:gap-4 lg:order-2 lg:max-w-none">
            <CrosswordBoard
              boardRef={boardRef}
              puzzleLevel={puzzleLevel}
              boardContainerStyle={boardContainerStyle}
              gapStyle={gapStyle}
              cellSizeStyle={cellSizeStyle}
              selectedWord={selectedWord}
              currentLetterIndex={currentLetterIndex}
              typedLetters={typedLetters}
              errorWords={_errorWords}
              correctWords={correctWords}
              onCellClick={handleCellClick}
            />
            {shouldUseMobileKeyboard && (
              <input
                ref={mobileInputRef}
                type="text"
                inputMode="text"
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                tabIndex={-1}
                aria-hidden="true"
                className="pointer-events-none absolute left-2 top-2 h-[1px] w-[1px] opacity-0"
                onChange={(e) => {
                  e.target.value = '';
                }}
              />
            )}
            {selectedWord && (
              <div
                className="mt-3 rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 text-center text-sm text-blue-900"
                role="status"
                aria-live="polite"
              >
                {t('game.keyboardHelp')}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 w-full sm:mt-6">
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-2">
            <DirectionCard
              title={t('game.across')}
              entries={acrossEntries}
              isHighlighted={selectedWord?.direction === 'across'}
            />
            <DirectionCard
              title={t('game.down')}
              entries={downEntries}
              isHighlighted={selectedWord?.direction === 'down'}
            />
          </div>
        </div>
      </div>

      <CrosswordCompletionDialog
        isComplete={isComplete}
        onPlayOriginal={handlePlayOriginal}
        onExit={handleExit}
      />
    </section>
  );
}
