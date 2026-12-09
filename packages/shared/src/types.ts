export type WinMode = "line" | "corners" | "full";

export type DrawIntervalSec = 0 | 3 | 5 | 8;

export type RoomPhase = "waiting" | "playing" | "finished";

export type CardAccent =
  | "cochineal"
  | "indigo"
  | "marigold"
  | "agave"
  | "terracotta";

export interface CardDefinition {
  id: string;
  number: number;
  zapotec: string;
  spanish: string;
  category: "fauna" | "cultura";
  accent: CardAccent;
  image: string;
  alt: string;
  culturalNote: string;
}

export interface RoomConfig {
  winMode: WinMode;
  intervalSec: DrawIntervalSec;
  maxPlayers: number;
}

export interface PlayerPublicState {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  board: string[];
  marks: string[];
  marksCount: number;
  accent: CardAccent;
}

export interface WinnerInfo {
  playerId: string;
  playerName: string;
  mode: WinMode;
  winningPattern: number[];
  claimedAt: number;
}

export interface RoomState {
  roomId: string;
  phase: RoomPhase;
  config: RoomConfig;
  players: PlayerPublicState[];
  currentCardId: string | null;
  drawnHistory: string[];
  remainingCount: number;
  totalCards: number;
  nextDrawAt: number | null;
  winner: WinnerInfo | null;
}

export interface JoinRoomPayload {
  roomId: string;
  name: string;
  sessionToken?: string;
}

export interface JoinRoomAck {
  ok: boolean;
  error?: string;
  playerId?: string;
  sessionToken?: string;
  roomId?: string;
}

export interface ActionAck {
  ok: boolean;
  reason?: string;
}

export interface ClientToServerEvents {
  "room:join": (
    payload: JoinRoomPayload,
    ack?: (res: JoinRoomAck) => void
  ) => void;
  "room:updateConfig": (
    payload: Partial<RoomConfig>,
    ack?: (res: ActionAck) => void
  ) => void;
  "room:addBot": (ack?: (res: ActionAck) => void) => void;
  "room:removeBot": (
    payload: { botId: string },
    ack?: (res: ActionAck) => void
  ) => void;
  "game:start": (ack?: (res: ActionAck) => void) => void;
  "game:drawNext": (ack?: (res: ActionAck) => void) => void;
  "game:toggleMark": (
    payload: { cardId: string },
    ack?: (res: ActionAck) => void
  ) => void;
  "game:claimLoteria": (ack?: (res: ActionAck) => void) => void;
  "game:rematch": (ack?: (res: ActionAck) => void) => void;
  "game:shuffleMyBoard": (ack?: (res: ActionAck) => void) => void;
}

export interface ServerToClientEvents {
  "room:state": (state: RoomState) => void;
  "game:notice": (payload: {
    kind: "info" | "warning" | "error" | "success";
    message: string;
  }) => void;
}
