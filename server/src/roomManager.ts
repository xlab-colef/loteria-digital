import { randomUUID } from "node:crypto";
import {
  ALL_CARD_IDS,
  BOARD_SIZE,
  CARD_BY_ID,
  canToggleMark,
  generateBoard,
  shuffle,
  validateWinClaim,
  type ActionAck,
  type CardAccent,
  type DrawIntervalSec,
  type JoinRoomAck,
  type PlayerPublicState,
  type RoomConfig,
  type RoomPhase,
  type RoomState,
  type WinMode,
  type WinnerInfo
} from "@loteria/shared";

const ACCENTS: readonly CardAccent[] = [
  "cochineal",
  "indigo",
  "marigold",
  "agave",
  "terracotta"
];

const BOT_NAMES = ["Biaani", "Niza", "Guidxi", "Yoo"];

export interface InternalPlayer {
  id: string;
  sessionToken: string;
  socketId: string | null;
  name: string;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  board: string[];
  marks: string[];
  accent: CardAccent;
}

export interface InternalRoom {
  roomId: string;
  phase: RoomPhase;
  config: RoomConfig;
  players: Map<string, InternalPlayer>;
  drawPile: string[];
  currentCardId: string | null;
  drawnHistory: string[];
  nextDrawAt: number | null;
  winner: WinnerInfo | null;
  drawTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  botTimers: Set<ReturnType<typeof setTimeout>>;
}

export interface RoomBroadcaster {
  emitState: (roomId: string, state: RoomState) => void;
  emitNotice: (
    socketId: string,
    kind: "info" | "warning" | "error" | "success",
    message: string
  ) => void;
  emitRoomNotice: (
    roomId: string,
    kind: "info" | "warning" | "error" | "success",
    message: string
  ) => void;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 12);
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly socketToPlayer = new Map<
    string,
    { roomId: string; playerId: string }
  >();
  private readonly broadcaster: RoomBroadcaster;

  constructor(broadcaster: RoomBroadcaster) {
    this.broadcaster = broadcaster;
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoomState(roomId: string): RoomState | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return this.toPublicState(room);
  }

  joinRoom(
    socketId: string,
    rawRoomId: string,
    rawName: string,
    sessionToken?: string
  ): JoinRoomAck {
    const roomId = normalizeRoomCode(rawRoomId) || generateRoomCode();
    const cleanName = rawName.trim().slice(0, 20) || "Jugador";

    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        roomId,
        phase: "waiting",
        config: { winMode: "line", intervalSec: 5, maxPlayers: 5 },
        players: new Map(),
        drawPile: shuffle(ALL_CARD_IDS),
        currentCardId: null,
        drawnHistory: [],
        nextDrawAt: null,
        winner: null,
        drawTimer: null,
        cleanupTimer: null,
        botTimers: new Set()
      };
      this.rooms.set(roomId, room);
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    // Check reconnection via sessionToken
    if (sessionToken) {
      for (const player of room.players.values()) {
        if (player.sessionToken === sessionToken && !player.isBot) {
          if (player.socketId && player.socketId !== socketId) {
            this.socketToPlayer.delete(player.socketId);
          }
          player.socketId = socketId;
          player.connected = true;
          if (rawName.trim()) {
            player.name = cleanName;
          }
          this.socketToPlayer.set(socketId, { roomId, playerId: player.id });
          this.broadcastRoom(room);
          return {
            ok: true,
            playerId: player.id,
            sessionToken: player.sessionToken,
            roomId
          };
        }
      }
    }

    if (room.players.size >= room.config.maxPlayers) {
      // Replace a bot automatically if the room is still waiting and a human joins
      if (room.phase === "waiting") {
        const bot = Array.from(room.players.values()).find((p) => p.isBot);
        if (bot) {
          room.players.delete(bot.id);
        }
      }
      if (room.players.size >= room.config.maxPlayers) {
        return {
          ok: false,
          error: "La sala está llena (máximo 5 jugadores)."
        };
      }
    }

    const hasHost = Array.from(room.players.values()).some(
      (p) => !p.isBot && p.isHost
    );
    const playerId = randomUUID();
    const newToken = randomUUID();
    const accent = ACCENTS[room.players.size % ACCENTS.length];

    const player: InternalPlayer = {
      id: playerId,
      sessionToken: newToken,
      socketId,
      name: cleanName,
      isHost: !hasHost,
      isBot: false,
      connected: true,
      board: generateBoard(ALL_CARD_IDS, BOARD_SIZE),
      marks: [],
      accent
    };

    room.players.set(playerId, player);
    this.socketToPlayer.set(socketId, { roomId, playerId });
    this.broadcastRoom(room);

    return {
      ok: true,
      playerId,
      sessionToken: newToken,
      roomId
    };
  }

  handleDisconnect(socketId: string): void {
    const binding = this.socketToPlayer.get(socketId);
    if (!binding) return;
    this.socketToPlayer.delete(socketId);

    const room = this.rooms.get(binding.roomId);
    if (!room) return;

    const player = room.players.get(binding.playerId);
    if (!player) return;

    if (room.phase === "waiting") {
      player.connected = false;
      player.socketId = null;
      this.ensureHost(room);
    } else {
      player.connected = false;
      player.socketId = null;
      if (player.isHost) {
        this.ensureHost(room);
      }
    }

    const anyConnectedHuman = Array.from(room.players.values()).some(
      (p) => !p.isBot && p.connected
    );

    if (!anyConnectedHuman) {
      this.clearTimers(room);
      // Grace period before removing abandoned waiting room (supports page reloads)
      if (!room.cleanupTimer) {
        room.cleanupTimer = setTimeout(() => {
          room.cleanupTimer = null;
          const stillEmpty = !Array.from(room.players.values()).some(
            (p) => !p.isBot && p.connected
          );
          if (stillEmpty) {
            this.clearTimers(room);
            this.rooms.delete(room.roomId);
          }
        }, 30_000);
        room.cleanupTimer.unref?.();
      }
    }

    this.broadcastRoom(room);
  }

  updateConfig(
    socketId: string,
    patch: Partial<RoomConfig>
  ): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede cambiar las reglas." };
    }
    if (room.phase !== "waiting") {
      return { ok: false, reason: "No puedes cambiar reglas con la partida iniciada." };
    }

    if (patch.winMode && ["line", "corners", "full"].includes(patch.winMode)) {
      room.config.winMode = patch.winMode as WinMode;
    }
    if (
      patch.intervalSec !== undefined &&
      [0, 3, 5, 8].includes(patch.intervalSec)
    ) {
      room.config.intervalSec = patch.intervalSec as DrawIntervalSec;
    }

    this.broadcastRoom(room);
    return { ok: true };
  }

  shuffleMyBoard(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (room.phase !== "waiting") {
      return { ok: false, reason: "Solo puedes cambiar de tabla antes de iniciar." };
    }

    player.board = generateBoard(ALL_CARD_IDS, BOARD_SIZE);
    player.marks = [];
    this.broadcastRoom(room);
    return { ok: true };
  }

  addBot(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede agregar oponentes." };
    }
    if (room.phase !== "waiting") {
      return { ok: false, reason: "Solo puedes agregar oponentes en la sala de espera." };
    }
    if (room.players.size >= room.config.maxPlayers) {
      return { ok: false, reason: "La mesa ya tiene 5 jugadores." };
    }

    const usedNames = new Set(
      Array.from(room.players.values()).map((p) => p.name)
    );
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) ??
      `Bot ${room.players.size + 1}`;
    const botId = `bot-${randomUUID().slice(0, 8)}`;

    room.players.set(botId, {
      id: botId,
      sessionToken: botId,
      socketId: null,
      name: botName,
      isHost: false,
      isBot: true,
      connected: true,
      board: generateBoard(ALL_CARD_IDS, BOARD_SIZE),
      marks: [],
      accent: ACCENTS[room.players.size % ACCENTS.length]
    });

    this.broadcastRoom(room);
    return { ok: true };
  }

  removeBot(socketId: string, botId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede quitar oponentes." };
    }
    if (room.phase !== "waiting") {
      return { ok: false, reason: "No puedes quitar oponentes durante la partida." };
    }
    const target = room.players.get(botId);
    if (!target || !target.isBot) {
      return { ok: false, reason: "Bot no encontrado." };
    }

    room.players.delete(botId);
    this.broadcastRoom(room);
    return { ok: true };
  }

  startGame(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede iniciar la partida." };
    }
    if (room.phase === "playing") {
      return { ok: false, reason: "La partida ya está en curso." };
    }

    this.clearTimers(room);
    room.phase = "playing";
    room.winner = null;
    room.drawnHistory = [];
    room.currentCardId = null;
    room.drawPile = shuffle(ALL_CARD_IDS);

    for (const p of room.players.values()) {
      p.marks = [];
    }

    this.drawNextInternal(room);
    return { ok: true };
  }

  drawNext(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede cantar la siguiente carta." };
    }
    if (room.phase !== "playing") {
      return { ok: false, reason: "La partida no está activa." };
    }

    if (room.drawTimer) {
      clearTimeout(room.drawTimer);
      room.drawTimer = null;
    }

    this.drawNextInternal(room);
    return { ok: true };
  }

  toggleMark(socketId: string, cardId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (room.phase !== "playing") {
      return { ok: false, reason: "La partida no está activa." };
    }

    const check = canToggleMark(
      cardId,
      player.board,
      room.drawnHistory,
      player.marks
    );

    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }

    if (check.action === "mark") {
      player.marks.push(cardId);
    } else {
      player.marks = player.marks.filter((id) => id !== cardId);
    }

    this.broadcastRoom(room);
    return { ok: true };
  }

  claimLoteria(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    return this.evaluateClaim(room, player, socketId);
  }

  rematch(socketId: string): ActionAck {
    const ctx = this.getPlayerContext(socketId);
    if (!ctx) return { ok: false, reason: "No estás en una sala." };
    const { room, player } = ctx;

    if (!player.isHost) {
      return { ok: false, reason: "Solo el anfitrión puede preparar la revancha." };
    }

    this.clearTimers(room);
    room.phase = "waiting";
    room.winner = null;
    room.currentCardId = null;
    room.drawnHistory = [];
    room.nextDrawAt = null;
    room.drawPile = shuffle(ALL_CARD_IDS);

    for (const p of room.players.values()) {
      p.board = generateBoard(ALL_CARD_IDS, BOARD_SIZE);
      p.marks = [];
    }

    this.broadcastRoom(room);
    return { ok: true };
  }

  destroyAll(): void {
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
    }
    this.rooms.clear();
    this.socketToPlayer.clear();
  }

  private evaluateClaim(
    room: InternalRoom,
    player: InternalPlayer,
    socketId: string | null
  ): ActionAck {
    if (room.phase !== "playing") {
      return { ok: false, reason: "La partida no está activa." };
    }

    const pattern = validateWinClaim(
      player.board,
      player.marks,
      room.drawnHistory,
      room.config.winMode
    );

    if (!pattern) {
      if (socketId) {
        this.broadcaster.emitNotice(
          socketId,
          "warning",
          "¡Falsa lotería! Aún te falta completar el patrón con cartas cantadas."
        );
      }
      return {
        ok: false,
        reason: "Aún no completas el patrón ganador."
      };
    }

    this.clearTimers(room);
    room.phase = "finished";
    room.nextDrawAt = null;
    room.winner = {
      playerId: player.id,
      playerName: player.name,
      mode: room.config.winMode,
      winningPattern: pattern,
      claimedAt: Date.now()
    };

    this.broadcastRoom(room);
    this.broadcaster.emitRoomNotice(
      room.roomId,
      "success",
      `¡Lotería! ${player.name} ganó la partida.`
    );
    return { ok: true };
  }

  private drawNextInternal(room: InternalRoom): void {
    if (room.phase !== "playing") return;

    if (room.drawPile.length === 0) {
      room.nextDrawAt = null;
      this.broadcastRoom(room);
      this.broadcaster.emitRoomNotice(
        room.roomId,
        "info",
        "Se cantaron todas las cartas del mazo. Revisa tu tabla o inicia una nueva ronda."
      );
      return;
    }

    const nextCard = room.drawPile.shift()!;
    room.currentCardId = nextCard;
    room.drawnHistory.push(nextCard);

    if (room.config.intervalSec > 0 && room.drawPile.length > 0) {
      const delayMs = room.config.intervalSec * 1000;
      room.nextDrawAt = Date.now() + delayMs;
      room.drawTimer = setTimeout(() => {
        room.drawTimer = null;
        this.drawNextInternal(room);
      }, delayMs);
    } else {
      room.nextDrawAt = null;
    }

    this.broadcastRoom(room);
    this.scheduleBotReactions(room, nextCard);
  }

  private scheduleBotReactions(room: InternalRoom, drawnCardId: string): void {
    for (const player of room.players.values()) {
      if (!player.isBot || !player.board.includes(drawnCardId)) continue;
      if (player.marks.includes(drawnCardId)) continue;

      const maxDelay =
        room.config.intervalSec > 0
          ? Math.max(900, room.config.intervalSec * 1000 - 700)
          : 2200;
      const delay = 800 + Math.floor(Math.random() * (maxDelay - 800));

      const timer = setTimeout(() => {
        room.botTimers.delete(timer);
        if (room.phase !== "playing") return;
        if (!player.marks.includes(drawnCardId)) {
          player.marks.push(drawnCardId);
          this.broadcastRoom(room);
        }

        const winning = validateWinClaim(
          player.board,
          player.marks,
          room.drawnHistory,
          room.config.winMode
        );
        if (winning) {
          const claimTimer = setTimeout(() => {
            room.botTimers.delete(claimTimer);
            this.evaluateClaim(room, player, null);
          }, 550);
          room.botTimers.add(claimTimer);
        }
      }, delay);

      room.botTimers.add(timer);
    }
  }

  private ensureHost(room: InternalRoom): void {
    const players = Array.from(room.players.values());
    const connectedHumans = players.filter((p) => !p.isBot && p.connected);
    const anyHuman = players.filter((p) => !p.isBot);

    if (connectedHumans.some((p) => p.isHost)) return;
    for (const p of players) p.isHost = false;

    const nextHost = connectedHumans[0] ?? anyHuman[0];
    if (nextHost) {
      nextHost.isHost = true;
    }
  }

  private clearTimers(room: InternalRoom): void {
    if (room.drawTimer) {
      clearTimeout(room.drawTimer);
      room.drawTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    for (const timer of room.botTimers) {
      clearTimeout(timer);
    }
    room.botTimers.clear();
  }

  private getPlayerContext(
    socketId: string
  ): { room: InternalRoom; player: InternalPlayer } | null {
    const binding = this.socketToPlayer.get(socketId);
    if (!binding) return null;
    const room = this.rooms.get(binding.roomId);
    if (!room) return null;
    const player = room.players.get(binding.playerId);
    if (!player) return null;
    return { room, player };
  }

  private broadcastRoom(room: InternalRoom): void {
    this.broadcaster.emitState(room.roomId, this.toPublicState(room));
  }

  private toPublicState(room: InternalRoom): RoomState {
    const players: PlayerPublicState[] = Array.from(room.players.values()).map(
      (p) => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        isBot: p.isBot,
        connected: p.connected,
        board: p.board.slice(),
        marks: p.marks.slice(),
        marksCount: p.marks.length,
        accent: p.accent
      })
    );

    return {
      roomId: room.roomId,
      phase: room.phase,
      config: { ...room.config },
      players,
      currentCardId: room.currentCardId,
      drawnHistory: room.drawnHistory.slice(),
      remainingCount: room.drawPile.length,
      totalCards: CARD_BY_ID.size,
      nextDrawAt: room.nextDrawAt,
      winner: room.winner ? { ...room.winner } : null
    };
  }
}
