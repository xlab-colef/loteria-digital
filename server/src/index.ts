import cors from "cors";
import express from "express";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents
} from "@loteria/shared";
import { RoomManager } from "./roomManager.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createLoteriaServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(
    httpServer,
    {
      cors: { origin: "*" }
    }
  );

  const manager = new RoomManager({
    emitState: (roomId, state) => {
      io.to(roomId).emit("room:state", state);
    },
    emitNotice: (socketId, kind, message) => {
      io.to(socketId).emit("game:notice", { kind, message });
    },
    emitRoomNotice: (roomId, kind, message) => {
      io.to(roomId).emit("game:notice", { kind, message });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, rooms: manager.getRoomCount() });
  });

  // Serve built client in production when client/dist exists
  const clientDist = path.resolve(__dirname, "../../client/dist");
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  io.on("connection", (socket) => {
    socket.on("room:join", (payload, ack) => {
      const res = manager.joinRoom(
        socket.id,
        payload.roomId,
        payload.name,
        payload.sessionToken
      );
      if (res.ok && res.roomId) {
        // Leave any previous custom rooms before joining the target room
        for (const r of socket.rooms) {
          if (r !== socket.id && r !== res.roomId) {
            socket.leave(r);
          }
        }
        socket.join(res.roomId);
        const state = manager.getRoomState(res.roomId);
        if (state) {
          socket.emit("room:state", state);
        }
      }
      ack?.(res);
    });

    socket.on("room:updateConfig", (payload, ack) => {
      ack?.(manager.updateConfig(socket.id, payload));
    });

    socket.on("room:addBot", (ack) => {
      ack?.(manager.addBot(socket.id));
    });

    socket.on("room:removeBot", (payload, ack) => {
      ack?.(manager.removeBot(socket.id, payload.botId));
    });

    socket.on("game:shuffleMyBoard", (ack) => {
      ack?.(manager.shuffleMyBoard(socket.id));
    });

    socket.on("game:start", (ack) => {
      ack?.(manager.startGame(socket.id));
    });

    socket.on("game:drawNext", (ack) => {
      ack?.(manager.drawNext(socket.id));
    });

    socket.on("game:toggleMark", (payload, ack) => {
      ack?.(manager.toggleMark(socket.id, payload.cardId));
    });

    socket.on("game:claimLoteria", (ack) => {
      ack?.(manager.claimLoteria(socket.id));
    });

    socket.on("game:rematch", (ack) => {
      ack?.(manager.rematch(socket.id));
    });

    socket.on("disconnect", () => {
      manager.handleDisconnect(socket.id);
    });
  });

  return { app, httpServer, io, manager };
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntrypoint) {
  const PORT = Number(process.env.PORT || 4567);
  const { httpServer } = createLoteriaServer();
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Lotería Zapoteca escuchando en http://0.0.0.0:${PORT}`);
  });
}
