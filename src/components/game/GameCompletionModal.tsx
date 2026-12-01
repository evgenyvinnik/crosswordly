import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import html2canvas from 'html2canvas-pro';
import GameField, { type GameLevel } from './GameField';
import DirectionCard from './DirectionCard';
import { encodePuzzleSolution } from '../../utils/puzzleEncoder';
import { trackPuzzleShare } from '../../utils/analytics';
import { reportPuzzleShared } from '../../utils/gameCenter';
import { usePuzzleSolvedSignal } from '../../hooks/usePuzzleSolvedSignal';
import {
  PUBLIC_SITE_URL,
  isNativeApp,
  shareImageNatively,
  shareLinkNatively,
} from '../../utils/nativePlatform';

type PlacedWord = {
  bankIndex: number;
  word: string;
  definition?: string;
  clueNumber?: number;
  placementId: string | number;
  direction: 'across' | 'down';
  wordId: string | number;
};

type GameCompletionModalProps = {
  onExit?: () => void;
  level: GameLevel;
  committedLetters: Record<string, string>;
  placedWords: Record<string, PlacedWord | null>;
  levelTitle?: string;
};

const COMPLETION_OVERLAY_STYLE =
  'fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0b0d12]/80 px-4 py-safe-8 backdrop-blur-sm';
const COMPLETION_DIALOG_STYLE =
  'relative z-10 my-auto w-full max-w-4xl rounded-3xl border border-white/10 bg-white/95 px-6 py-8 text-center shadow-[0_40px_120px_rgba(15,23,42,0.5)] sm:px-10';
const COMPLETION_DOWNLOAD_BUTTON_STYLE =
  'inline-flex flex-1 items-center justify-center rounded-full border border-[#1a1a1b] bg-transparent px-8 py-3 text-base font-semibold text-[#1a1a1b] shadow-sm transition hover:bg-[#f6f5f0]';
const COMPLETION_NEXT_BUTTON_STYLE =
  'inline-flex flex-1 items-center justify-center rounded-full bg-[#1a1a1b] px-8 py-3 text-base font-semibold text-white shadow-lg transition hover:bg-black';
const COMPLETION_PUZZLE_CONTAINER_STYLE =
  'mt-8 max-h-[calc(100vh-16rem)] overflow-y-auto rounded-2xl bg-white p-6';

/**
 * Modal displayed when a level is successfully completed.
 * Provides options to download the completed puzzle, share it, or proceed to the next level.
 *
 * @param props - Component properties
 * @param props.onExit - Callback to exit the modal (e.g., go to next level)
 * @param props.level - The completed level data
 * @param props.committedLetters - The final state of the grid letters
 * @param props.placedWords - The final state of placed words
 * @param props.levelTitle - Title of the completed level
 */
const GameCompletionModal = ({
  onExit,
  level,
  committedLetters,
  placedWords,
  levelTitle,
}: GameCompletionModalProps) => {
  const { t, i18n } = useTranslation();
  const puzzleRef = useRef<HTMLDivElement>(null);
  const downloadPuzzleRef = useRef<HTMLDivElement>(null);
  const [showCopiedMessage, setShowCopiedMessage] = useState(false);
  // The modal only shows once the level is solved
  usePuzzleSolvedSignal(true);

  const getPlacementKey = (placementId: string | number) => placementId.toString();

  const handleDownload = async () => {
    if (!downloadPuzzleRef.current) return;

    try {
      // Temporarily make the download version visible for capture
      downloadPuzzleRef.current.style.position = 'absolute';
      downloadPuzzleRef.current.style.left = '-9999px';
      downloadPuzzleRef.current.style.display = 'block';

      const canvas = await html2canvas(downloadPuzzleRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
      });

      // Hide it again
      downloadPuzzleRef.current.style.display = 'none';

      const fileName = `crossword-${level.id || 'puzzle'}.png`;
      const dataUrl = canvas.toDataURL('image/png');
      if (isNativeApp) {
        await shareImageNatively(dataUrl, fileName);
      } else {
        const link = document.createElement('a');
        link.download = fileName;
        link.href = dataUrl;
        link.click();
      }

      trackPuzzleShare(level.id, 'download');
    } catch (error) {
      console.error('Failed to download crossword:', error);
    }
  };

  const handleShare = async () => {
    // Extract the user-selected words (not the original level words)
    const acrossWords = level.words
      .filter((word) => word.direction === 'across')
      .sort((a, b) => {
        const aNum = a.clueNumber ?? Number.MAX_SAFE_INTEGER;
        const bNum = b.clueNumber ?? Number.MAX_SAFE_INTEGER;
        if (aNum !== bNum) return aNum - bNum;
        return getPlacementKey(a.id).localeCompare(getPlacementKey(b.id));
      })
      .map((word) => {
        const placedWord = placedWords[getPlacementKey(word.id)];
        return placedWord ? placedWord.word.toLowerCase() : word.word.toLowerCase();
      });

    const downWords = level.words
      .filter((word) => word.direction === 'down')
      .sort((a, b) => {
        const aNum = a.clueNumber ?? Number.MAX_SAFE_INTEGER;
        const bNum = b.clueNumber ?? Number.MAX_SAFE_INTEGER;
        if (aNum !== bNum) return aNum - bNum;
        return getPlacementKey(a.id).localeCompare(getPlacementKey(b.id));
      })
      .map((word) => {
        const placedWord = placedWords[getPlacementKey(word.id)];
        return placedWord ? placedWord.word.toLowerCase() : word.word.toLowerCase();
      });

    // Get the base level ID (remove 'shared-' prefix if present)
    const baseLevelId = level.id.startsWith('shared-') ? level.id.replace('shared-', '') : level.id;

    const solution = {
      levelId: baseLevelId,
      across: acrossWords,
      down: downWords,
    };

    const encoded = encodePuzzleSolution(solution);

    // Build URL with locale prefix if not English
    const currentLang = i18n.language.split('-')[0];
    const langPrefix = currentLang && currentLang !== 'en' ? `/${currentLang}` : '';
    const siteUrl = isNativeApp
      ? PUBLIC_SITE_URL
      : `${window.location.origin}${window.location.pathname}`;
    const shareUrl = `${siteUrl}#${langPrefix}/crossword/${encoded}`;

    if (isNativeApp) {
      try {
        await shareLinkNatively(shareUrl, t('crossword.challenge'));
        trackPuzzleShare(baseLevelId, 'copy');
        reportPuzzleShared();
      } catch {
        // The player dismissed the share sheet
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      trackPuzzleShare(baseLevelId, 'copy');
      setShowCopiedMessage(true);
      setTimeout(() => setShowCopiedMessage(false), 2000);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      // Fallback: try to select the text
      alert(`Share this link: ${shareUrl}`);
    }
  };

  const acrossWords = level.words
    .filter((word) => word.direction === 'across')
    .sort((a, b) => {
      const aNum = a.clueNumber ?? Number.MAX_SAFE_INTEGER;
      const bNum = b.clueNumber ?? Number.MAX_SAFE_INTEGER;
      if (aNum !== bNum) return aNum - bNum;
      return getPlacementKey(a.id).localeCompare(getPlacementKey(b.id));
    });

  const downWords = level.words
    .filter((word) => word.direction === 'down')
    .sort((a, b) => {
      const aNum = a.clueNumber ?? Number.MAX_SAFE_INTEGER;
      const bNum = b.clueNumber ?? Number.MAX_SAFE_INTEGER;
      if (aNum !== bNum) return aNum - bNum;
      return getPlacementKey(a.id).localeCompare(getPlacementKey(b.id));
    });

  const acrossEntries = acrossWords.map((word) => {
    const placementKey = getPlacementKey(word.id);
    const entry = placedWords[placementKey];
    return {
      key: word.id,
      clueNumber: word.clueNumber,
      isCompleted: true,
      description: entry?.definition,
    };
  });

  const downEntries = downWords.map((word) => {
    const placementKey = getPlacementKey(word.id);
    const entry = placedWords[placementKey];
    return {
      key: word.id,
      clueNumber: word.clueNumber,
      isCompleted: true,
      description: entry?.definition,
    };
  });

  return (
    <>
      <div className={COMPLETION_OVERLAY_STYLE} role="dialog" aria-modal="true">
        <div className="absolute inset-0" aria-hidden="true" />
        <div className={COMPLETION_DIALOG_STYLE}>
          <h2 className="text-3xl font-semibold text-[#111213] sm:text-[2.25rem]">
            {t('game.levelComplete')}
          </h2>

          {/* Buttons wrap onto a second row in narrow Split View windows and long translations */}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              className={COMPLETION_DOWNLOAD_BUTTON_STYLE}
              onClick={handleDownload}
            >
              {t('game.download')}
            </button>
            <button
              type="button"
              className="relative inline-flex flex-1 items-center justify-center overflow-hidden rounded-full border border-[#1a1a1b] bg-transparent px-8 py-3 text-base font-semibold text-[#1a1a1b] shadow-sm transition hover:bg-[#f6f5f0]"
              onClick={handleShare}
            >
              {showCopiedMessage ? (
                <span className="animate-pulse">{t('game.copiedToClipboard')}</span>
              ) : (
                t('game.share')
              )}
            </button>
            <button type="button" className={COMPLETION_NEXT_BUTTON_STYLE} onClick={onExit}>
              {t('game.next')}
            </button>
          </div>

          <div ref={puzzleRef} className={COMPLETION_PUZZLE_CONTAINER_STYLE}>
            <div className="mb-6 flex justify-center">
              <GameField level={level} committedLetters={committedLetters} overlay={null} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <DirectionCard
                title={t('game.across')}
                entries={acrossEntries}
                isHighlighted={false}
              />
              <DirectionCard title={t('game.down')} entries={downEntries} isHighlighted={false} />
            </div>
          </div>
        </div>
      </div>

      {/* Hidden download version without filled letters */}
      <div ref={downloadPuzzleRef} style={{ display: 'none' }} className="bg-white p-8">
        <h3 className="mb-6 text-center text-2xl font-semibold text-[#111213]">
          {levelTitle || level.name || 'Crossword Puzzle'}
        </h3>
        <div className="mb-6 flex justify-center">
          <GameField
            level={{ ...level, prefilledLetters: {} }}
            committedLetters={{}}
            overlay={null}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <DirectionCard title={t('game.across')} entries={acrossEntries} isHighlighted={false} />
          <DirectionCard title={t('game.down')} entries={downEntries} isHighlighted={false} />
        </div>
      </div>
    </>
  );
};

export default GameCompletionModal;
