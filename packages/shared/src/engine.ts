import type { WinMode } from "./types.js";

export const BOARD_SIZE = 16;

export const LINE_PATTERNS: readonly (readonly number[])[] = [
  // Rows
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
  [12, 13, 14, 15],
  // Columns
  [0, 4, 8, 12],
  [1, 5, 9, 13],
  [2, 6, 10, 14],
  [3, 7, 11, 15],
  // Diagonals
  [0, 5, 10, 15],
  [3, 6, 9, 12]
];

export const CORNERS_PATTERN: readonly number[] = [0, 3, 12, 15];

export const FULL_PATTERN: readonly number[] = Array.from(
  { length: BOARD_SIZE },
  (_, i) => i
);

export function shuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateBoard(
  deckIds: readonly string[],
  size: number = BOARD_SIZE,
  rng: () => number = Math.random
): string[] {
  if (deckIds.length < size) {
    throw new Error(
      `Deck must contain at least ${size} cards, got ${deckIds.length}`
    );
  }
  return shuffle(deckIds, rng).slice(0, size);
}

export function canToggleMark(
  cardId: string,
  board: readonly string[],
  drawnHistory: readonly string[],
  currentMarks: readonly string[]
): { ok: boolean; action?: "mark" | "unmark"; reason?: string } {
  if (!board.includes(cardId)) {
    return { ok: false, reason: "La carta no pertenece a tu tablero." };
  }
  if (currentMarks.includes(cardId)) {
    return { ok: true, action: "unmark" };
  }
  if (!drawnHistory.includes(cardId)) {
    return { ok: false, reason: "Esa carta aún no ha sido cantada." };
  }
  return { ok: true, action: "mark" };
}

export function findWinningPattern(
  board: readonly string[],
  marks: ReadonlySet<string> | readonly string[],
  mode: WinMode
): number[] | null {
  if (board.length !== BOARD_SIZE) return null;
  const markSet = marks instanceof Set ? marks : new Set(marks);

  const isPatternComplete = (pattern: readonly number[]) =>
    pattern.every((idx) => {
      const cardId = board[idx];
      return Boolean(cardId) && markSet.has(cardId);
    });

  if (mode === "line") {
    for (const pattern of LINE_PATTERNS) {
      if (isPatternComplete(pattern)) return pattern.slice();
    }
    return null;
  }

  if (mode === "corners") {
    return isPatternComplete(CORNERS_PATTERN) ? CORNERS_PATTERN.slice() : null;
  }

  return isPatternComplete(FULL_PATTERN) ? FULL_PATTERN.slice() : null;
}

export function validateWinClaim(
  board: readonly string[],
  marks: readonly string[],
  drawnHistory: readonly string[],
  mode: WinMode
): number[] | null {
  const drawnSet = new Set(drawnHistory);
  const verifiedMarks = marks.filter((cardId) => drawnSet.has(cardId));
  return findWinningPattern(board, verifiedMarks, mode);
}
