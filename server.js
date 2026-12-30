import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req, _res, next) => {
  console.log(`[HTTP] ${req.method} ${req.url}`);
  next();
});

// Serve the 61 official OVERLOAD card PNG artworks directly from ./images
const imagesDir = path.join(__dirname, 'images');
app.use('/images', express.static(imagesDir, { maxAge: '1d' }));

// In-memory rooms for local / multi-tab Private Tables & PvP synchronization
const rooms = new Map();
const roomSockets = new Map(); // code -> Set<WebSocket>
const BOT_NAMES = ['BOT_VIPER', 'BOT_KESTREL', 'BOT_APEX', 'BOT_NULL', 'BOT_VOLT', 'BOT_CIPHER'];

function normalizeCode(raw = '') {
  return String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function createEmptySeats() {
  return Array.from({ length: 6 }, (_, idx) => ({
    seatIndex: idx,
    status: 'open',
    id: null,
    callsign: null,
    avatarId: (idx % 6) + 1,
    isBot: false,
    botDifficulty: 'tactical',
    ready: false,
    isHost: false,
    emote: null,
    emoteTs: 0,
  }));
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  const sockets = roomSockets.get(code);
  if (!room || !sockets) return;
  const payload = JSON.stringify({ type: 'room_state', room });
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function broadcastRelay(code, senderWs, msg) {
  const sockets = roomSockets.get(code);
  if (!sockets) return;
  const payload = JSON.stringify(msg);
  for (const ws of sockets) {
    if (ws !== senderWs && ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    activeRooms: rooms.size,
    onlineOperatives: 128 + rooms.size * 3,
  });
});

app.post('/api/rooms', (req, res) => {
  const { playerId, callsign, avatarId, mode = 'private', limit = 21, roundCount = 3, botCount = 0 } = req.body || {};
  const code = generateRoomCode();
  const seats = createEmptySeats();
  seats[0] = {
    seatIndex: 0,
    status: 'occupied',
    id: playerId || `host_${Date.now()}`,
    callsign: callsign || 'AGENT_0001',
    avatarId: avatarId || 1,
    isBot: false,
    ready: true,
    isHost: true,
    emote: null,
    emoteTs: 0,
  };

  for (let i = 1; i <= Math.min(5, Number(botCount) || 0); i++) {
    seats[i] = {
      seatIndex: i,
      status: 'bot',
      id: `bot_${code}_${i}`,
      callsign: BOT_NAMES[(i - 1) % BOT_NAMES.length],
      avatarId: ((i + 1) % 6) + 1,
      isBot: true,
      botDifficulty: 'tactical',
      ready: true,
      isHost: false,
      emote: null,
      emoteTs: 0,
    };
  }

  const room = {
    code,
    mode,
    hostId: seats[0].id,
    roundCount: roundCount === 5 ? 5 : 3,
    limit: limit === 15 ? 15 : 21,
    status: 'lobby',
    seats,
    createdAt: Date.now(),
  };
  rooms.set(code, room);
  res.json({ room });
});

app.get('/api/rooms/:code', (req, res) => {
  const code = normalizeCode(req.params.code);
  const room = rooms.get(code);
  if (!room) {
    return res.status(404).json({ error: 'ROOM_NOT_FOUND', code });
  }
  res.json({ room });
});

// Serve built production frontend
const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).send('OVERLOAD backend ready. Run `npm run build` to compile frontend assets.');
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  let boundCode = null;
  let boundPlayerId = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    const code = normalizeCode(msg.code || boundCode || '');
    if (!code) return;

    if (msg.type === 'join_room') {
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'error', message: `Table ${code} not found.` }));
        return;
      }

      boundCode = code;
      boundPlayerId = msg.player?.id;
      if (!roomSockets.has(code)) roomSockets.set(code, new Set());
      roomSockets.get(code).add(ws);

      const alreadySeated = room.seats.find((s) => s.id === boundPlayerId);
      if (!alreadySeated && msg.player?.id) {
        const openSeat = room.seats.find((s) => s.status === 'open');
        if (openSeat) {
          openSeat.status = 'occupied';
          openSeat.id = msg.player.id;
          openSeat.callsign = msg.player.callsign;
          openSeat.avatarId = msg.player.avatarId || ((openSeat.seatIndex % 6) + 1);
          openSeat.isBot = false;
          openSeat.ready = false;
          openSeat.isHost = room.hostId === msg.player.id;
        }
      }
      broadcastRoom(code);
      return;
    }

    const room = rooms.get(code);
    if (!room) return;

    if (msg.type === 'toggle_ready') {
      const seat = room.seats.find((s) => s.id === msg.playerId);
      if (seat && !seat.isBot) {
        seat.ready = !seat.ready;
        broadcastRoom(code);
      }
    } else if (msg.type === 'fill_bots') {
      if (room.hostId !== msg.playerId) return;
      let botIdx = 0;
      for (const seat of room.seats) {
        if (seat.status === 'open') {
          while (room.seats.some((s) => s.callsign === BOT_NAMES[botIdx % BOT_NAMES.length]) && botIdx < 12) {
            botIdx++;
          }
          seat.status = 'bot';
          seat.id = `bot_${code}_${seat.seatIndex}_${Date.now()}`;
          seat.callsign = BOT_NAMES[botIdx % BOT_NAMES.length];
          seat.avatarId = ((seat.seatIndex + 2) % 6) + 1;
          seat.isBot = true;
          seat.botDifficulty = msg.difficulty || 'tactical';
          seat.ready = true;
          seat.isHost = false;
          botIdx++;
        }
      }
      broadcastRoom(code);
    } else if (msg.type === 'add_single_bot') {
      if (room.hostId !== msg.playerId) return;
      const openSeat = room.seats.find((s) => s.seatIndex === msg.seatIndex && s.status === 'open')
        || room.seats.find((s) => s.status === 'open');
      if (openSeat) {
        const usedNames = new Set(room.seats.map((s) => s.callsign));
        const name = BOT_NAMES.find((n) => !usedNames.has(n)) || `BOT_${openSeat.seatIndex + 1}`;
        openSeat.status = 'bot';
        openSeat.id = `bot_${code}_${openSeat.seatIndex}_${Date.now()}`;
        openSeat.callsign = name;
        openSeat.avatarId = ((openSeat.seatIndex + 2) % 6) + 1;
        openSeat.isBot = true;
        openSeat.botDifficulty = msg.difficulty || 'tactical';
        openSeat.ready = true;
        openSeat.isHost = false;
        broadcastRoom(code);
      }
    } else if (msg.type === 'kick_seat') {
      if (room.hostId !== msg.playerId) return;
      const seat = room.seats.find((s) => s.seatIndex === msg.seatIndex);
      if (seat && seat.id !== room.hostId) {
        room.seats[seat.seatIndex] = {
          seatIndex: seat.seatIndex,
          status: 'open',
          id: null,
          callsign: null,
          avatarId: (seat.seatIndex % 6) + 1,
          isBot: false,
          botDifficulty: 'tactical',
          ready: false,
          isHost: false,
          emote: null,
          emoteTs: 0,
        };
        broadcastRoom(code);
      }
    } else if (msg.type === 'update_settings') {
      if (room.hostId !== msg.playerId) return;
      if (msg.roundCount === 3 || msg.roundCount === 5) room.roundCount = msg.roundCount;
      if (msg.limit === 15 || msg.limit === 21) room.limit = msg.limit;
      broadcastRoom(code);
    } else if (msg.type === 'emote') {
      const seat = room.seats.find((s) => s.id === msg.playerId);
      if (seat) {
        seat.emote = String(msg.text || '').slice(0, 24);
        seat.emoteTs = Date.now();
        broadcastRoom(code);
      }
    } else if (msg.type === 'start_match') {
      if (room.hostId !== msg.playerId) return;
      room.status = 'playing';
      broadcastRoom(code);
      broadcastRelay(code, ws, { type: 'match_started', code, room });
    } else if (msg.type === 'match_sync') {
      broadcastRelay(code, ws, msg);
    }
  });

  ws.on('close', () => {
    if (boundCode && roomSockets.has(boundCode)) {
      roomSockets.get(boundCode).delete(ws);
      const room = rooms.get(boundCode);
      if (room && boundPlayerId && room.status === 'lobby') {
        const seat = room.seats.find((s) => s.id === boundPlayerId && !s.isHost);
        if (seat) {
          room.seats[seat.seatIndex] = {
            seatIndex: seat.seatIndex,
            status: 'open',
            id: null,
            callsign: null,
            avatarId: (seat.seatIndex % 6) + 1,
            isBot: false,
            botDifficulty: 'tactical',
            ready: false,
            isHost: false,
            emote: null,
            emoteTs: 0,
          };
          broadcastRoom(boundCode);
        }
      }
    }
  });
});

const port = Number(process.env.PORT || 8080);
const host =
  process.env.HOST ||
  (process.env.K_SERVICE || process.env.RENDER || process.env.NODE_ENV === 'production'
    ? '0.0.0.0'
    : '127.0.0.1');

server.listen(port, host, () => {
  console.log(`OVERLOAD server running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});
