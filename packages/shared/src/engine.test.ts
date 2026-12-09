import { describe, expect, it } from "vitest";
import {
  ALL_CARD_IDS,
  ZAPOTEC_DECK,
  canToggleMark,
  findWinningPattern,
  generateBoard,
  validateWinClaim
} from "./index.js";

describe("ZAPOTEC_DECK", () => {
  it("contains 20 unique cards with valid numbers and Zapotec names", () => {
    expect(ZAPOTEC_DECK).toHaveLength(20);
    const ids = new Set(ZAPOTEC_DECK.map((c) => c.id));
    const numbers = new Set(ZAPOTEC_DECK.map((c) => c.number));
    expect(ids.size).toBe(20);
    expect(numbers.size).toBe(20);
  });
});

describe("generateBoard", () => {
  it("creates 16 unique cards from the 20-card deck", () => {
    const board = generateBoard(ALL_CARD_IDS);
    expect(board).toHaveLength(16);
    expect(new Set(board).size).toBe(16);
  });

  it("throws when deck has fewer cards than board size", () => {
    expect(() => generateBoard(["a", "b"], 16)).toThrow();
  });
});

describe("canToggleMark", () => {
  const board = ALL_CARD_IDS.slice(0, 16);

  it("rejects marking a card not on the board", () => {
    const res = canToggleMark(ALL_CARD_IDS[19], board, [ALL_CARD_IDS[19]], []);
    expect(res.ok).toBe(false);
  });

  it("rejects marking an uncalled card", () => {
    const res = canToggleMark(board[0], board, [board[1]], []);
    expect(res.ok).toBe(false);
  });

  it("allows marking a called card and unmarking an already marked card", () => {
    const markRes = canToggleMark(board[0], board, [board[0]], []);
    expect(markRes).toEqual({ ok: true, action: "mark" });

    const unmarkRes = canToggleMark(board[0], board, [board[0]], [board[0]]);
    expect(unmarkRes).toEqual({ ok: true, action: "unmark" });
  });
});

describe("findWinningPattern & validateWinClaim", () => {
  const board = ALL_CARD_IDS.slice(0, 16);

  it("detects row, column, and diagonal wins in line mode", () => {
    expect(findWinningPattern(board, [board[4], board[5], board[6], board[7]], "line")).toEqual([
      4, 5, 6, 7
    ]);
    expect(findWinningPattern(board, [board[1], board[5], board[9], board[13]], "line")).toEqual([
      1, 5, 9, 13
    ]);
    expect(findWinningPattern(board, [board[0], board[5], board[10], board[15]], "line")).toEqual([
      0, 5, 10, 15
    ]);
    expect(findWinningPattern(board, [board[0], board[1], board[2]], "line")).toBeNull();
  });

  it("detects four corners mode", () => {
    expect(
      findWinningPattern(board, [board[0], board[3], board[12], board[15]], "corners")
    ).toEqual([0, 3, 12, 15]);
    expect(findWinningPattern(board, [board[0], board[1], board[2], board[3]], "corners")).toBeNull();
  });

  it("detects full board mode", () => {
    expect(findWinningPattern(board, board.slice(0, 15), "full")).toBeNull();
    expect(findWinningPattern(board, board, "full")).toHaveLength(16);
  });

  it("rejects win claims backed by uncalled cards", () => {
    const fakeMarks = [board[0], board[1], board[2], board[3]];
    const drawnOnlyThree = [board[0], board[1], board[2]];
    expect(validateWinClaim(board, fakeMarks, drawnOnlyThree, "line")).toBeNull();
    expect(validateWinClaim(board, fakeMarks, fakeMarks, "line")).toEqual([0, 1, 2, 3]);
  });
});
