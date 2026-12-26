const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');

const MAX = 150;              // số máy tối đa mỗi phòng
const MAX_TALK = 60000;       // mỗi lượt nói tối đa 60 giây
const app = express();
app.use(express.static(__dirname + '/public'));
const server = http.createServer(app);
const wss = new WebSocketServer({ server, maxPayload: 8192 });
const rooms = new Map();
let nextId = 0;
const banned = new Map();       // người bị mời ra chờ 10 phút
const fails = new Map();        // đếm số lần nhập sai
setInterval(() => fails.clear(), 60000);

const send = (ws, d) => ws.readyState === 1 && ws.send(JSON.stringify(d));
const each = (r, fn) => r.users.forEach(fn);
const state = r => each(r, u => {
  const t = r.talker && r.talker !== u ? r.talker : null;
  send(u, {
    t: 'state', lead: [...r.users][0] === u, count: r.users.size, talker: t && t.name,
    priv: t && r.to ? (r.to === u ? 'me' : 'other') : '',
    members: [...r.users].filter(m => m !== u).map(m => ({ id: m.id, name: m.name, muted: !!m.muted }))
  });
});

function release(r) {
  clearTimeout(r.timer);
  r.talker = r.to = null;
  state(r);
}

wss.on('connection', (ws, req) => {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  let r, key;
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', (data, binary) => {
    if (binary) {
      // chỉ chuyển tiếp tiếng của người đang giữ kênh, bỏ qua máy mạng quá chậm
      if (r && r.talker === ws) each(r, u => u !== ws && (!r.to || r.to === u) && u.readyState === 1 && u.bufferedAmount < 64000 && u.send(data));
      return;
    }
    let d;
    try { d = JSON.parse(data); } catch { return; }
    if (!d) return;
    if (d.t === 'join' && !r) {
      key = String(d.room).toLowerCase().slice(0, 24);
      const pass = String(d.pass || '').slice(0, 30);
      const tag = ip + '|' + key;
      if (fails.get(tag) >= 10) return send(ws, { t: 'wrong', wait: true });
      // người vào đầu tiên đặt mật khẩu cho phòng
      const found = rooms.get(key) || { users: new Set(), talker: null, pass };
      if (found.pass !== pass) {
        fails.set(tag, (fails.get(tag) || 0) + 1);
        return send(ws, { t: 'wrong' });
      }
      if (found.users.size >= MAX) return send(ws, { t: 'full' });
      const who = tag + '|' + String(d.name).slice(0, 10);
      if (banned.get(who) > Date.now()) return send(ws, { t: 'kick' });
      ws.who = who;
      r = found;
      rooms.set(key, r);
      ws.name = String(d.name).slice(0, 10);
      ws.id = ++nextId;
      r.users.add(ws);
      state(r);
    }
    if (!r) return;
    if ((d.t === 'mute' || d.t === 'kick') && [...r.users][0] === ws) {
      const m = [...r.users].find(u => u.id === d.id && u !== ws);
      if (!m) return;
      if (d.t === 'kick') {
        banned.set(m.who, Date.now() + 600000);
        send(m, { t: 'kick' });
        return m.close();
      }
      m.muted = !m.muted;
      if (m.muted && r.talker === m) { send(m, { t: 'muted' }); release(r); } else state(r);
    }
    if (d.t === 'tx' && d.on) {
      if (ws.muted) return send(ws, { t: 'muted' });
      if (r.talker) return send(ws, { t: 'busy' });
      const target = d.to ? [...r.users].find(u => u.id === d.to) : null;
      if (d.to && !target) return send(ws, { t: 'busy' });
      r.talker = ws;
      r.to = target;
      r.timer = setTimeout(() => { send(ws, { t: 'stop' }); release(r); }, MAX_TALK);
      send(ws, { t: 'go' });
      state(r);
    }
    if (d.t === 'tx' && !d.on && r.talker === ws) release(r);
    if (d.t === 'sos' && Date.now() - (ws.sosAt || 0) > 10000) {
      ws.sosAt = Date.now();
      const num = v => (typeof v === 'number' ? v : null);
      each(r, u => u !== ws && send(u, { t: 'sos', name: ws.name, lat: num(d.lat), lon: num(d.lon) }));
    }
    if (d.t === 'ring' && Date.now() - (ws.rang || 0) > 5000) {
      ws.rang = Date.now();
      each(r, u => u !== ws && send(u, { t: 'ring' }));
    }
  });
  ws.on('close', () => {
    if (!r) return;
    r.users.delete(ws);
    if (!r.users.size) { clearTimeout(r.timer); rooms.delete(key); }
    else if (r.talker === ws) release(r);
    else state(r);
  });
});

setInterval(() => wss.clients.forEach(ws => {
  if (!ws.alive) return ws.terminate();
  ws.alive = false;
  ws.ping();
}), 15000);

server.listen(process.env.PORT || 3000, () => console.log('Bộ đàm đang chạy'));
