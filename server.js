import express from "express";
import http from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

// === Cartas disponibles ===
const ALL_CARDS = [
  "carta1.jpeg","carta2.jpeg","carta3.jpeg","carta4.jpeg",
  "carta5.jpeg","carta6.jpeg","carta7.jpeg","carta8.jpeg",
  "carta9.jpeg","carta10.jpeg","carta11.jpeg","carta12.jpeg",
  "carta13.jpeg","carta14.jpeg","carta15.jpeg","carta16.jpeg"
];

const rooms = {};

function shuffleArray(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawNextCard(roomId) {
  const room = rooms[roomId];
  if (!room) return;

  if (!room.drawPile || room.drawPile.length === 0) {
    room.drawPile = shuffleArray(ALL_CARDS);
  }

  room.currentCard = room.drawPile.shift();
  io.to(roomId).emit("roomState", buildRoomState(roomId));
  io.to(roomId).emit("updateCard", room.currentCard);
}

function startRoomDrawing(roomId) {
  const room = rooms[roomId];
  if (!room || room.timer) return;

  if (!room.drawPile || room.drawPile.length === 0) {
    room.drawPile = shuffleArray(ALL_CARDS);
  }

  drawNextCard(roomId);
  room.timer = setInterval(() => drawNextCard(roomId), 5000);
}

function stopRoomDrawing(roomId) {
  const room = rooms[roomId];
  if (room?.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
}

io.on("connection", (socket) => {
  console.log("Conectado:", socket.id);

  socket.on("joinRoom", ({ roomId, name }) => {
    if (!roomId) return;

    if (!rooms[roomId]) {
      rooms[roomId] = {
        players: {},
        drawPile: shuffleArray(ALL_CARDS),
        currentCard: null,
        timer: null
      };
    }

    const room = rooms[roomId];
    const playersCount = Object.keys(room.players).length;

    // === LIMITE DE 10 JUGADORES ===
    if (playersCount >= 10) {
      socket.emit("roomFull");
      return;
    }

    socket.join(roomId);

    const board = shuffleArray(ALL_CARDS).slice(0, 16);

    room.players[socket.id] = {
      id: socket.id,
      name,
      board,
      marks: []
    };

    startRoomDrawing(roomId);
    io.to(roomId).emit("roomState", buildRoomState(roomId));
  });

  socket.on("markCard", ({ roomId, cardName }) => {
    const room = rooms[roomId];
    if (!room) return;

    const player = room.players[socket.id];
    if (!player) return;

    if (!room.currentCard || cardName !== room.currentCard) {
      socket.emit("invalidMark", { cardName });
      return;
    }

    if (!player.board.includes(cardName)) {
      socket.emit("invalidMark", { cardName });
      return;
    }

    if (!player.marks.includes(cardName)) {
      player.marks.push(cardName);
      io.to(roomId).emit("roomState", buildRoomState(roomId));
    }

    if (player.marks.length >= player.board.length) {
      io.to(roomId).emit("anunciarGanador", player.name);
      stopRoomDrawing(roomId);
    }
  });

  socket.on("disconnecting", () => {
    const joinedRooms = Array.from(socket.rooms);

    joinedRooms.forEach(r => {
      if (rooms[r]?.players?.[socket.id]) {
        delete rooms[r].players[socket.id];

        if (Object.keys(rooms[r].players).length === 0) {
          stopRoomDrawing(r);
          delete rooms[r];
        } else {
          io.to(r).emit("roomState", buildRoomState(r));
        }
      }
    });
  });
});

function buildRoomState(roomId) {
  const room = rooms[roomId];
  if (!room) return { players: [], currentCard: null };

  const players = Object.entries(room.players).map(([id, p]) => ({
    id,
    name: p.name,
    board: p.board,
    marks: p.marks
  }));

  return {
    players,
    currentCard: room.currentCard
  };
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Servidor en puerto " + PORT));





