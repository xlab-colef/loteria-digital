import { afterEach, describe, expect, it } from "vitest";
import { io as clientIo, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  JoinRoomAck,
  RoomState,
  ServerToClientEvents
} from "@loteria/shared";
import { createLoteriaServer } from "./index.js";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

describe("Loteria Multiplayer Server Integration", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it("handles two players with duplicate names, manual draws, valid marking, and valid win claim", async () => {
    const { httpServer, io, manager } = createLoteriaServer();
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    if (!address || typeof address === "string") throw new Error("No port");
    const url = `http://localhost:${address.port}`;

    const s1: TestSocket = clientIo(url, { transports: ["websocket"] });
    const s2: TestSocket = clientIo(url, { transports: ["websocket"] });

    cleanups.push(async () => {
      s1.disconnect();
      s2.disconnect();
      manager.destroyAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const box: { state: RoomState | null } = { state: null };
    s1.on("room:state", (state) => {
      box.state = state;
    });

    const join1 = await new Promise<JoinRoomAck>((resolve) =>
      s1.emit("room:join", { roomId: "OAX20", name: "Ana" }, resolve)
    );
    const join2 = await new Promise<JoinRoomAck>((resolve) =>
      s2.emit("room:join", { roomId: "OAX20", name: "Ana" }, resolve)
    );

    expect(join1.ok).toBe(true);
    expect(join2.ok).toBe(true);
    expect(join1.playerId).not.toBe(join2.playerId);

    // Host switches to manual cantor and corners win mode
    const cfgAck = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("room:updateConfig", { intervalSec: 0, winMode: "corners" }, (r) =>
        resolve(r!)
      )
    );
    expect(cfgAck.ok).toBe(true);

    // Start game
    const startAck = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("game:start", (r) => resolve(r!))
    );
    expect(startAck.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 40));
    expect(box.state?.phase).toBe("playing");
    expect(box.state?.drawnHistory).toHaveLength(1);

    // Draw all remaining 19 cards manually so all 4 corners of player 1 are guaranteed called
    for (let i = 0; i < 19; i++) {
      await new Promise<void>((resolve) =>
        s1.emit("game:drawNext", () => resolve())
      );
    }

    await new Promise((r) => setTimeout(r, 40));
    const p1 = box.state!.players.find((p) => p.id === join1.playerId)!;
    const cornerIndices = [0, 3, 12, 15];

    // False claim before marking corners must fail
    const badClaim = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("game:claimLoteria", (r) => resolve(r!))
    );
    expect(badClaim.ok).toBe(false);

    // Mark the 4 corners
    for (const idx of cornerIndices) {
      const ack = await new Promise<{ ok: boolean }>((resolve) =>
        s1.emit("game:toggleMark", { cardId: p1.board[idx] }, (r) => resolve(r!))
      );
      expect(ack.ok).toBe(true);
    }

    // Now claim must succeed and finish the game
    const goodClaim = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("game:claimLoteria", (r) => resolve(r!))
    );
    expect(goodClaim.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 40));
    expect(box.state?.phase).toBe("finished");
    expect(box.state?.winner?.playerId).toBe(join1.playerId);
    expect(box.state?.winner?.winningPattern).toEqual([0, 3, 12, 15]);

    // Rematch resets to waiting with new boards
    const rematchAck = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("game:rematch", (r) => resolve(r!))
    );
    expect(rematchAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(box.state?.phase).toBe("waiting");
    expect(box.state?.winner).toBeNull();
    expect(box.state?.drawnHistory).toHaveLength(0);
  });

  it("supports bots and sessionToken reconnection during an active game", async () => {
    const { httpServer, io, manager } = createLoteriaServer();
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const address = httpServer.address();
    if (!address || typeof address === "string") throw new Error("No port");
    const url = `http://localhost:${address.port}`;

    const s1: TestSocket = clientIo(url, { transports: ["websocket"] });
    let s1Reconnected: TestSocket | null = null;

    cleanups.push(async () => {
      s1.disconnect();
      s1Reconnected?.disconnect();
      manager.destroyAll();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    });

    const box: { state: RoomState | null } = { state: null };
    s1.on("room:state", (next) => {
      box.state = next;
    });

    const join = await new Promise<JoinRoomAck>((resolve) =>
      s1.emit("room:join", { roomId: "BOTS1", name: "Xhunaxhi" }, resolve)
    );
    expect(join.ok).toBe(true);

    const botAck = await new Promise<{ ok: boolean }>((resolve) =>
      s1.emit("room:addBot", (r) => resolve(r!))
    );
    expect(botAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 40));
    expect(box.state?.players).toHaveLength(2);
    expect(box.state?.players.some((p) => p.isBot)).toBe(true);

    // Start in manual mode and mark first drawn card if on board
    await new Promise<void>((resolve) =>
      s1.emit("room:updateConfig", { intervalSec: 0 }, () => resolve())
    );
    await new Promise<void>((resolve) =>
      s1.emit("game:start", () => resolve())
    );
    await new Promise((r) => setTimeout(r, 40));
    const originalBoard = box.state!.players[0].board;

    // Disconnect and reconnect using sessionToken
    s1.disconnect();
    await new Promise((r) => setTimeout(r, 40));

    s1Reconnected = clientIo(url, { transports: ["websocket"] });
    const reBox: { state: RoomState | null } = { state: null };
    s1Reconnected.on("room:state", (next) => {
      reBox.state = next;
    });

    const rejoin = await new Promise<JoinRoomAck>((resolve) =>
      s1Reconnected!.emit(
        "room:join",
        {
          roomId: "BOTS1",
          name: "Xhunaxhi",
          sessionToken: join.sessionToken
        },
        resolve
      )
    );
    expect(rejoin.ok).toBe(true);
    expect(rejoin.playerId).toBe(join.playerId);
    await new Promise((r) => setTimeout(r, 40));
    expect(reBox.state?.players[0].board).toEqual(originalBoard);
    expect(reBox.state?.players[0].connected).toBe(true);
  });
});
