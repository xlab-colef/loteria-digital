document.addEventListener("DOMContentLoaded", () => {
  const socket = io();

  // DOM
  const cartContainer = document.getElementById("cartas");
  const cartaActualImg = document.getElementById("carta-actual");
  const listaJugadoresEl = document.getElementById("lista-jugadores");
  const ganadorBanner = document.getElementById("ganador-banner");

  let myBoard = [];
  let myMarks = new Set();
  let roomId = null;
  let playerName = null;
  let currentCard = null;

  // name/sala
  const urlParams = new URLSearchParams(window.location.search);
  playerName = urlParams.get("name") || prompt("Tu nombre:") || ("Jugador" + Math.floor(Math.random()*1000));
  roomId = urlParams.get("sala") || prompt("Código de sala (deja vacío para generar):") || null;

  if (!roomId) {
    roomId = Math.floor(1000 + Math.random() * 9000).toString();
    alert("Sala creada: " + roomId + "\nComparte esta URL: " + window.location.origin + window.location.pathname + "?sala=" + roomId + "&name=" + encodeURIComponent(playerName));
    const newUrl = window.location.origin + window.location.pathname + "?sala=" + roomId + "&name=" + encodeURIComponent(playerName);
    window.history.replaceState({}, "", newUrl);
  } else {
    if (!urlParams.get("name")) {
      const newUrl = window.location.origin + window.location.pathname + "?sala=" + roomId + "&name=" + encodeURIComponent(playerName);
      window.history.replaceState({}, "", newUrl);
    }
  }

  socket.emit("joinRoom", { roomId, name: playerName });

  // sala llena (10 ahora)
  socket.on("roomFull", () => {
    alert("La sala ya tiene 10 jugadores. Intenta otra sala.");
  });

  // --- RENDER TABLERO ---
  function renderMyBoard() {
    cartContainer.innerHTML = "";
    myBoard.forEach(cardName => {
      const div = document.createElement("div");
      div.className = "carta";
      div.dataset.nombre = cardName;

      const img = document.createElement("img");
      img.src = `imagenes/${cardName}`;
      img.alt = cardName;
      div.appendChild(img);

      div.addEventListener("click", () => attemptMark(div, cardName));

      div.tabIndex = 0;
      div.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") attemptMark(div, cardName);
      });

      cartContainer.appendChild(div);
    });

    myMarks.forEach(name => markCardVisually(name));
  }

  function attemptMark(div, cardName) {
    if (!currentCard || cardName !== currentCard) {
      flashInvalid(div);
      return;
    }
    if (div.classList.contains("marcada")) return;

    div.classList.add("marcada");
    myMarks.add(cardName);
    socket.emit("markCard", { roomId, cardName });
  }

  function flashInvalid(el) {
    el.style.transition = "box-shadow 0.12s ease";
    el.style.boxShadow = "0 0 0 3px rgba(255,0,0,0.5)";
    setTimeout(() => { el.style.boxShadow = ""; }, 300);
  }

  function markCardVisually(cardName) {
    const cardEls = Array.from(document.querySelectorAll(".carta"));
    const target = cardEls.find(c => c.dataset.nombre === cardName);
    if (target && !target.classList.contains("marcada")) {
      target.classList.add("marcada");
    }
  }

  // --- NUEVO: LISTA DE JUGADORES ---
  function actualizarListaJugadores(players) {
    listaJugadoresEl.innerHTML = "";
    players.forEach(p => {
      const div = document.createElement("div");
      div.className = "jugador-item";
      div.textContent = p.name;
      listaJugadoresEl.appendChild(div);
    });
  }

  // === ROOM STATE ===
  socket.on("roomState", (state) => {
    if (!state) return;

    currentCard = state.currentCard || null;
    if (currentCard) cartaActualImg.src = `imagenes/${currentCard}`;

    const me = state.players.find(p => p.name === playerName && p.board);
    if (me) {
      myBoard = me.board.slice();
      myMarks = new Set(me.marks || []);
      renderMyBoard();
    }

    actualizarListaJugadores(state.players);
  });

  socket.on("updateCard", (cardName) => {
    currentCard = cardName;
    if (currentCard) cartaActualImg.src = `imagenes/${currentCard}`;
  });

  socket.on("invalidMark", ({ cardName }) => {
    const cardEls = Array.from(document.querySelectorAll(".carta"));
    const target = cardEls.find(c => c.dataset.nombre === cardName);
    if (target) target.classList.remove("marcada");
    myMarks.delete(cardName);
  });

  socket.on("anunciarGanador", (winnerName) => {
    ganadorBanner.textContent = `🏆 ${winnerName} ha ganado la LOTERÍA COMPLETA 🏆`;
    ganadorBanner.style.display = "block";
    setTimeout(() => { ganadorBanner.style.display = "none"; }, 10000);
  });
});































