// GeoFront Online — серверная функция для Netlify.
// Аккаунты, комнаты, синхронизация карты, чат и таблица лидеров.
// Данные хранятся в Netlify Blobs (бесплатно, ничего настраивать не нужно).
import crypto from "node:crypto";

const MAX_EVENTS = 400;          // сколько последних событий хранить в комнате
const ONLINE_SEC = 45;           // игрок считается в комнате, если был активен за последние N секунд
const ROOM_TTL = 10 * 60 * 1000; // пустая комната исчезает из списка через 10 минут
const MAX_OP = 400_000;          // макс. размер одной операции (байт)
const MAX_SNAP = 3_000_000;      // макс. размер снимка карты (байт)

const now = () => Date.now();
// фильтр оскорблений на сервере (клиентский фильтр можно выключить только для себя)
const BAD = /(х[уy][йияюеёeё]|п[иi]зд|[её]б[ауеи]|еб[ауеинл]|бля|сук[аиу]|мудак|мудил|п[иеi]д[оа]р|гандон|шлюх|залуп|долбо|уеб|ху[йе]л|f+u+c+k|sh[i1]t|b[i1]tch|cunt|n[i1]gg|fag+ot|whore)/i;
const censor = (t) => String(t).split(/(\s+)/).map((w) => (BAD.test(w) ? w.charAt(0) + "*".repeat(Math.max(2, w.length - 1)) : w)).join("");
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const b64u = (b) => Buffer.from(b).toString("base64url");
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const fail = (code, msg) => { throw new HttpError(code, msg); };

// ---------- хранилище: обёртка с повтором при одновременной записи
async function getJSON(store, key) {
  const r = await store.getWithMetadata(key, { type: "json" });
  return r ? { data: r.data, etag: r.etag } : { data: null, etag: null };
}
async function update(store, key, fn, tries = 8) {
  for (let i = 0; i < tries; i++) {
    const { data, etag } = await getJSON(store, key);
    const next = await fn(data);
    if (next === undefined) return data;
    const opts = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
    const res = await store.setJSON(key, next, opts);
    if (!res || res.modified !== false) return next;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 90 * (i + 1)));
  }
  fail(409, "Сервер занят, попробуйте ещё раз");
}

// ---------- токены
async function secret(store, env) {
  if (env.GF_SECRET) return env.GF_SECRET;
  let s = await store.get("meta/secret");
  if (!s) {
    const fresh = crypto.randomBytes(32).toString("hex");
    await store.set("meta/secret", fresh, { onlyIfNew: true });
    s = (await store.get("meta/secret")) || fresh;
  }
  return s;
}
function sign(sec, payload) {
  const body = b64u(JSON.stringify(payload));
  const mac = crypto.createHmac("sha256", sec).update(body).digest("base64url");
  return body + "." + mac;
}
function verify(sec, token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const good = crypto.createHmac("sha256", sec).update(body).digest("base64url");
  if (mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    if (p.exp < now()) return null;
    return p;
  } catch { return null; }
}
const hashPass = (pass, salt) => crypto.scryptSync(String(pass), salt, 32).toString("hex");

function publicUser(u) { return { nick: u.nick, sec: u.sec || 0, created: u.created }; }

// ---------- роли (3D World Update): ADMIN — только аккаунт владельца. Почта владельца хранится
// в переменной окружения Netlify OWNER_EMAIL и никогда не попадает в клиентский код.
const roleOf = (u, env) => (u && env.OWNER_EMAIL && u.email === String(env.OWNER_EMAIL).trim().toLowerCase()) ? "ADMIN" : "PLAYER";
const ACC = { glasses: ["sun", "round", "rect", "color"], hat: ["cap_red", "cap_blue", "cap_black", "panama", "beanie", "crown"], extra: ["phones", "backpack"] };
const EMOTES_BASE = ["wave", "like", "heart", "clap", "laugh", "dance", "surprise", "punch"];
// GeoPoints: что можно открыть и сколько стоит. Rainbow не продаётся никогда.
const SHOP = { crown: 300, color: 120, backpack: 100, phones: 80, cap_black: 60, robot: 120, flip: 150, celebrate: 80, confetti: 100, bow: 60, disco: 200 };
const EMOTES_ALL = [...EMOTES_BASE, "robot", "flip", "celebrate", "confetti", "bow", "disco"];
const owns = (u, role, item) => role === "ADMIN" || !(item in SHOP) || ((u && u.owned) || []).includes(item);
function cleanLook(l, role, u) {
  l = l && typeof l === "object" ? l : {};
  const color = /^#[0-9a-f]{6}$/i.test(String(l.color || "")) ? String(l.color).toLowerCase() : "#ff8a2a";
  const ok = (cat, v) => ACC[cat].includes(v) && owns(u, role, v);
  return {
    color,
    rainbow: role === "ADMIN" && !!l.rainbow,          // Rainbow нельзя получить, купить или включить обычному игроку
    glasses: ok("glasses", l.glasses) ? l.glasses : null,
    hat: ok("hat", l.hat) ? l.hat : null,
    extras: Array.isArray(l.extras) ? [...new Set(l.extras.filter((x) => ok("extra", x)))] : [],
  };
}
const day = () => new Date().toISOString().slice(0, 10);
const QUESTS = [
  { id: "login", n: "Зайти в игру сегодня", goal: 1, gp: 25 },
  { id: "online10", n: "Провести 10 минут в онлайне", goal: 600, gp: 30 },
  { id: "ops5", n: "Сделать 5 изменений карты в онлайн-комнате", goal: 5, gp: 20 },
  { id: "chat3", n: "Написать 3 сообщения в чат комнаты", goal: 3, gp: 10 },
];
const ACHIEVE = [
  { id: "hour", n: "Провести в онлайне 1 час", gp: 100, test: (u) => (u.sec || 0) >= 3600 },
  { id: "ops50", n: "Сделать 50 изменений карты в онлайне", gp: 100, test: (u) => (u.opsTotal || 0) >= 50 },
  { id: "chat50", n: "Отправить 50 сообщений в чат", gp: 50, test: (u) => (u.chatTotal || 0) >= 50 },
];
// начисление за задания и достижения — только на сервере
function progress(u, key, inc) {
  const d = day();
  if (!u.q || u.q.d !== d) u.q = { d, p: {}, done: [] };
  u.q.p[key] = (u.q.p[key] || 0) + inc;
  for (const q of QUESTS) if (!u.q.done.includes(q.id) && (u.q.p[q.id] || 0) >= q.goal) { u.q.done.push(q.id); u.gp = (u.gp || 0) + q.gp; }
  u.ach = u.ach || [];
  for (const a of ACHIEVE) if (!u.ach.includes(a.id) && a.test(u)) { u.ach.push(a.id); u.gp = (u.gp || 0) + a.gp; }
}
function gpView(u, role) {
  const d = day(), q = u.q && u.q.d === d ? u.q : { p: {}, done: [] };
  return {
    gp: u.gp || 0, role, owned: role === "ADMIN" ? Object.keys(SHOP) : (u.owned || []), shop: SHOP,
    quests: QUESTS.map((x) => ({ id: x.id, n: x.n, goal: x.goal, gp: x.gp, p: Math.min(x.goal, q.p[x.id] || 0), done: q.done.includes(x.id) })),
    ach: ACHIEVE.map((a) => ({ id: a.id, n: a.n, gp: a.gp, done: (u.ach || []).includes(a.id) })),
  };
}
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0; };

// ---------- комнаты
function genCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = ""; for (let i = 0; i < 6; i++) c += A[crypto.randomInt(A.length)];
  return c;
}
const activePlayers = (meta) => Object.entries(meta.players || {})
  .filter(([, p]) => now() - p.last < ONLINE_SEC * 1000)
  .map(([uid, p]) => ({ uid, nick: p.nick, color: p.color, host: uid === meta.host }));

const COLORS = ["#e0b24f", "#5fb3ff", "#ff7a6b", "#7bd88f", "#c792ea", "#ffcb6b", "#82aaff", "#f78c6c", "#89ddff", "#c3e88d", "#ff5370", "#b2ccd6"];

async function touchIndex(store, meta) {
  const players = activePlayers(meta).length;
  await update(store, "rooms/index", (idx) => {
    idx = idx || { rooms: {} };
    const t = now();
    for (const [c, r] of Object.entries(idx.rooms)) if (t - r.updated > ROOM_TTL) delete idx.rooms[c];
    if (meta.closed) delete idx.rooms[meta.code];
    else idx.rooms[meta.code] = { code: meta.code, name: meta.name, host: meta.hostNick, max: meta.max, private: !!meta.private, players, scenario: meta.scenario || "", created: meta.created, updated: t };
    return idx;
  });
}

async function pushEvent(store, code, ev) {
  let seq = 0;
  await update(store, `room/${code}/ev`, (doc) => {
    doc = doc || { seq: 0, list: [] };
    seq = doc.seq + 1;
    doc.seq = seq;
    doc.list.push({ ...ev, seq, t: now() });
    if (doc.list.length > MAX_EVENTS) doc.list = doc.list.slice(-MAX_EVENTS);
    return doc;
  });
  return seq;
}

async function presence(store, code, user, force) {
  let meta = null, changed = false;
  await update(store, `room/${code}/meta`, (m) => {
    if (!m || m.closed) fail(404, "Комната не найдена или закрыта");
    const p = m.players[user.uid];
    const fresh = p && now() - p.last < ONLINE_SEC * 1000;
    if (!force && p && now() - p.last < 15000) { meta = m; return undefined; }
    if (!p) {
      if (activePlayers(m).length >= m.max) fail(403, "Комната заполнена");
      const used = new Set(Object.values(m.players).map((x) => x.color));
      m.players[user.uid] = { nick: user.nick, color: COLORS.find((c) => !used.has(c)) || COLORS[Object.keys(m.players).length % COLORS.length], last: now(), joined: now() };
      changed = true;
    } else {
      if (!fresh) changed = true;
      p.last = now(); p.nick = user.nick;
    }
    m.updated = now();
    meta = m;
    return m;
  });
  return { meta, changed };
}

// ---------- обработчик действий
export async function handle(body, { store, env = {}, ip = "" }) {
  const action = String(body.action || "");
  const sec = await secret(store, env);
  const auth = () => {
    const p = verify(sec, body.token);
    if (!p) fail(401, "Нужно войти в аккаунт");
    return p;
  };

  switch (action) {
    case "ping": return { ok: true, t: now() };

    case "register": {
      const email = clean(body.email, 120).toLowerCase();
      const nick = clean(body.nick, 20);
      const pass = String(body.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(400, "Неверная почта");
      if (pass.length < 6) fail(400, "Пароль минимум 6 символов");
      if (nick.length < 3) fail(400, "Ник минимум 3 символа");
      if (!/^[\p{L}\p{N}_\-. ]+$/u.test(nick)) fail(400, "В нике только буквы, цифры, пробел, _ - .");
      const uid = sha("u:" + email).slice(0, 24);
      const nickKey = "nicks/" + sha(nick.toLowerCase()).slice(0, 32);
      if (await store.get("users/" + uid)) fail(409, "Эта почта уже зарегистрирована — войдите");
      const taken = await store.get(nickKey);
      if (taken && taken !== uid) fail(409, "Этот ник уже занят");
      const salt = crypto.randomBytes(16).toString("hex");
      const user = { uid, email, nick, salt, hash: hashPass(pass, salt), created: now(), sec: 0, lastBeat: 0 };
      const r = await store.setJSON("users/" + uid, user, { onlyIfNew: true });
      if (r && r.modified === false) fail(409, "Эта почта уже зарегистрирована — войдите");
      await store.set(nickKey, uid);
      const token = sign(sec, { uid, nick, exp: now() + 1000 * 3600 * 24 * 60 });
      return { token, user: publicUser(user) };
    }

    case "login": {
      const email = clean(body.email, 120).toLowerCase();
      const uid = sha("u:" + email).slice(0, 24);
      const user = await store.get("users/" + uid, { type: "json" });
      if (!user || hashPass(body.password || "", user.salt) !== user.hash) fail(401, "Неверная почта или пароль");
      const token = sign(sec, { uid, nick: user.nick, exp: now() + 1000 * 3600 * 24 * 60 });
      return { token, user: publicUser(user) };
    }

    case "me": {
      const p = auth();
      const user = await store.get("users/" + p.uid, { type: "json" });
      if (!user) fail(401, "Аккаунт не найден");
      return { user: publicUser(user) };
    }

    case "profile": {
      const p = auth();
      const user = await store.get("users/" + p.uid, { type: "json" });
      if (!user) fail(401, "Аккаунт не найден");
      const role = roleOf(user, env);
      return { uid: p.uid, nick: user.nick, role, look: user.look ? cleanLook(user.look, role, user) : null, ...gpView(user, role) };
    }

    case "profile_set": {
      const p = auth();
      let out = null, role = "PLAYER";
      await update(store, "users/" + p.uid, (u) => {
        if (!u) fail(401, "Аккаунт не найден");
        role = roleOf(u, env);
        out = cleanLook(body.look, role, u);
        u.look = out; u.lookAt = now();
        return u;
      });
      return { role, look: out };
    }

    case "rooms": {
      const idx = (await store.get("rooms/index", { type: "json" })) || { rooms: {} };
      const t = now();
      const list = Object.values(idx.rooms).filter((r) => !r.private && t - r.updated < ROOM_TTL).sort((a, b) => b.players - a.players || b.updated - a.updated).slice(0, 60);
      return { rooms: list };
    }

    case "create": {
      const p = auth();
      const name = clean(body.name, 40) || `Комната ${p.nick}`;
      const max = Math.max(2, Math.min(16, parseInt(body.max, 10) || 8));
      const snap = body.snap;
      if (snap && JSON.stringify(snap).length > MAX_SNAP) fail(413, "Карта слишком большая");
      let code = "";
      for (let i = 0; i < 6; i++) { code = genCode(); if (!(await store.get(`room/${code}/meta`))) break; }
      const meta = { code, name, host: p.uid, hostNick: p.nick, max, private: !!body.private, scenario: clean(body.scenario, 30), created: now(), updated: now(), players: {} };
      await store.setJSON(`room/${code}/meta`, meta);
      await store.setJSON(`room/${code}/ev`, { seq: 0, list: [] });
      if (snap) await store.setJSON(`room/${code}/snap`, { seq: 0, upto: 0, by: p.uid, t: now(), state: snap });
      const { meta: m } = await presence(store, code, p, true);
      await pushEvent(store, code, { type: "sys", text: `${p.nick} создал(а) комнату` });
      await touchIndex(store, m);
      return { code, room: roomInfo(m) };
    }

    case "join": {
      const p = auth();
      const code = clean(body.code, 8).toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) fail(400, "Код комнаты — 6 символов");
      const { meta, changed } = await presence(store, code, p, true);
      if (changed) await pushEvent(store, code, { type: "sys", text: `${p.nick} зашёл(ла) в комнату` });
      await touchIndex(store, meta);
      const snap = await store.get(`room/${code}/snap`, { type: "json" });
      const ev = (await store.get(`room/${code}/ev`, { type: "json" })) || { seq: 0, list: [] };
      const from = snap ? (snap.upto != null ? snap.upto : snap.seq) : 0;
      return { code, room: roomInfo(meta), snap: snap ? { seq: snap.seq, upto: snap.upto || 0, state: snap.state, by: snap.by } : null, events: ev.list.filter((e) => e.seq > from), seq: ev.seq, you: { uid: p.uid, color: meta.players[p.uid].color } };
    }

    case "poll": {
      const p = auth();
      const code = clean(body.code, 8).toUpperCase();
      const since = parseInt(body.since, 10) || 0;
      const { meta, changed } = await presence(store, code, p, false);
      if (changed) { await pushEvent(store, code, { type: "sys", text: `${p.nick} вернулся(ась)` }); await touchIndex(store, meta); }
      const ev = (await store.get(`room/${code}/ev`, { type: "json" })) || { seq: 0, list: [] };
      let events = ev.list.filter((e) => e.seq > since);
      let resync = false;
      if (since && ev.list.length && ev.list[0].seq > since + 1) resync = true; // пропустили события — нужен свежий снимок
      return { seq: ev.seq, events, resync, players: activePlayers(meta), room: roomInfo(meta) };
    }

    case "send": {
      const p = auth();
      const code = clean(body.code, 8).toUpperCase();
      const ev = body.ev || {};
      const meta = await store.get(`room/${code}/meta`, { type: "json" });
      if (!meta || meta.closed) fail(404, "Комната закрыта");
      if (!meta.players[p.uid]) fail(403, "Вы не в этой комнате");
      let out;
      if (ev.type === "chat") {
        const text = censor(clean(ev.text, 300));
        if (!text) fail(400, "Пустое сообщение");
        out = { type: "chat", uid: p.uid, nick: p.nick, color: meta.players[p.uid].color, text };
      } else if (ev.type === "op") {
        const raw = JSON.stringify(ev.geom || []);
        if (raw.length > MAX_OP) fail(413, "Слишком большая операция");
        out = { type: "op", uid: p.uid, nick: p.nick, cid: clean(ev.cid, 40), side: clean(ev.side, 8), geom: ev.geom, kind: clean(ev.kind, 20), name: clean(ev.name, 80), hash: clean(ev.hash, 20) };
      } else if (ev.type === "snap") {
        if (!ev.state || JSON.stringify(ev.state).length > MAX_SNAP) fail(413, "Карта слишком большая");
        const upto = Math.max(0, parseInt(ev.upto, 10) || 0);
        const seq = await pushEvent(store, code, { type: "snap", uid: p.uid, nick: p.nick, cid: clean(ev.cid, 40), reason: clean(ev.reason, 40), hash: clean(ev.hash, 20), upto });
        await store.setJSON(`room/${code}/snap`, { seq, upto, by: p.uid, t: now(), state: ev.state });
        return { seq };
      } else if (ev.type === "hash") {
        out = { type: "hash", uid: p.uid, hash: clean(ev.hash, 20), ver: parseInt(ev.ver, 10) || 0 };
      } else fail(400, "Неизвестное событие");
      const seq = await pushEvent(store, code, out);
      if (out.type === "chat" || out.type === "op") {
        try { await update(store, "users/" + p.uid, (u) => { if (!u) return undefined; if (out.type === "chat") { u.chatTotal = (u.chatTotal || 0) + 1; progress(u, "chat3", 1); } else { u.opsTotal = (u.opsTotal || 0) + 1; progress(u, "ops5", 1); } return u; }); } catch {}
      }
      return { seq };
    }

    case "gp": {
      const p = auth();
      let view = null;
      await update(store, "users/" + p.uid, (u) => {
        if (!u) fail(401, "Аккаунт не найден");
        const role = roleOf(u, env);
        const fresh = !(u.q && u.q.d === day() && (u.q.p.login || 0) > 0);
        if (fresh) progress(u, "login", 1);      // ежедневный вход
        view = gpView(u, role);
        return fresh ? u : undefined;
      });
      return view;
    }

    case "gp_buy": {
      const p = auth();
      const item = String(body.item || "");
      if (!(item in SHOP)) fail(400, "Этот предмет нельзя купить");
      let view = null;
      await update(store, "users/" + p.uid, (u) => {
        if (!u) fail(401, "Аккаунт не найден");
        const role = roleOf(u, env);
        u.owned = u.owned || [];
        if (role === "ADMIN" || u.owned.includes(item)) { view = gpView(u, role); return undefined; }
        if ((u.gp || 0) < SHOP[item]) fail(402, "Не хватает GeoPoints");
        u.gp -= SHOP[item]; u.owned.push(item);
        view = gpView(u, role);
        return u;
      });
      return view;
    }

    case "pos3d": {
      // позиции персонажей в 3D (и 2D-игроков — по центру их карты), только для игроков комнаты
      const p = auth();
      const code = clean(body.code, 8).toUpperCase();
      const meta = await store.get(`room/${code}/meta`, { type: "json" });
      if (!meta || meta.closed) fail(404, "Комната закрыта");
      if (!meta.players[p.uid]) fail(403, "Вы не в этой комнате");
      const b = body.s && typeof body.s === "object" ? body.s : {};
      let extra = null;
      if (body.full) {
        const u = await store.get("users/" + p.uid, { type: "json" });
        const role = roleOf(u, env);
        extra = { role, look: cleanLook(u && u.look, role, u), owned: role === "ADMIN" ? Object.keys(SHOP) : ((u && u.owned) || []) };
      }
      let out = {};
      await update(store, `room/${code}/p3d`, (doc) => {
        doc = doc || { p: {} };
        const prev = doc.p[p.uid] || {};
        const owned = extra ? extra.owned : prev.owned || [];
        const em = EMOTES_ALL.includes(b.em) && (EMOTES_BASE.includes(b.em) || owned.includes(b.em) || (extra ? extra.role : prev.role) === "ADMIN") ? b.em : null;
        doc.p[p.uid] = {
          nick: p.nick, color: meta.players[p.uid].color,
          role: extra ? extra.role : prev.role || "PLAYER", look: extra ? extra.look : prev.look || null, owned,
          mode: b.mode === "3d" ? "3d" : "2d", x: num(b.x, -20000, 20000), y: num(b.y, -20000, 20000), z: num(b.z, -50, 400), h: num(b.h, -100, 100),
          sp: num(b.sp, 0, 30), an: clean(b.an, 8), em, es: parseInt(b.es, 10) || 0, side: clean(b.side, 8), t: now(),
        };
        for (const [k, v] of Object.entries(doc.p)) if (now() - v.t > 15000) delete doc.p[k];
        out = doc.p;
        return doc;
      });
      const list = Object.entries(out).filter(([uid]) => uid !== p.uid).map(([uid, v]) => { const { owned, ...rest } = v; return { uid, ...rest }; });
      return { players: list, t: now() };
    }

    case "report": {
      const p = auth();
      const rep = { by: p.uid, byNick: p.nick, code: clean(body.code, 8), uid: clean(body.uid, 40), nick: clean(body.nick, 20), text: clean(body.text, 300), seq: parseInt(body.seq, 10) || 0, t: now() };
      await update(store, "reports", (doc) => { doc = doc || { list: [] }; doc.list.push(rep); if (doc.list.length > 500) doc.list = doc.list.slice(-500); return doc; });
      return { ok: true };
    }

    case "snap": {
      auth();
      const code = clean(body.code, 8).toUpperCase();
      const snap = await store.get(`room/${code}/snap`, { type: "json" });
      return { snap };
    }

    case "leave": {
      const p = auth();
      const code = clean(body.code, 8).toUpperCase();
      let meta = null;
      await update(store, `room/${code}/meta`, (m) => {
        if (!m || !m.players[p.uid]) return undefined;
        m.players[p.uid].last = 0;
        if (m.host === p.uid) { const next = activePlayers(m)[0]; if (next) { m.host = next.uid; m.hostNick = next.nick; } }
        if (!activePlayers(m).length) m.closed = true;
        meta = m; return m;
      });
      if (meta) {
        if (!meta.closed) await pushEvent(store, code, { type: "sys", text: `${p.nick} вышел(ла) из комнаты` });
        await touchIndex(store, meta);
      }
      return { ok: true };
    }

    case "beat": {
      // учёт времени в онлайне для таблицы лидеров
      const p = auth();
      const want = Math.max(0, Math.min(60, parseInt(body.sec, 10) || 0));
      let total = 0, nick = p.nick, added = 0;
      await update(store, "users/" + p.uid, (u) => {
        if (!u) fail(401, "Аккаунт не найден");
        const since = u.lastBeat ? (now() - u.lastBeat) / 1000 : 60;
        added = Math.floor(Math.min(want, since + 5));
        if (added <= 0) { total = u.sec || 0; return undefined; }
        const before = u.sec || 0;
        u.sec = before + added; u.lastBeat = now(); total = u.sec; nick = u.nick;
        u.gp = (u.gp || 0) + Math.floor(u.sec / 60) - Math.floor(before / 60);   // 1 GeoPoint за минуту онлайна
        progress(u, "online10", added);
        return u;
      });
      if (added > 0) {
        await update(store, "leaderboard", (lb) => {
          lb = lb || { list: {} };
          lb.list[p.uid] = { nick, sec: total, t: now() };
          const arr = Object.entries(lb.list).sort((a, b) => b[1].sec - a[1].sec);
          if (arr.length > 500) lb.list = Object.fromEntries(arr.slice(0, 500));
          return lb;
        });
      }
      return { sec: total };
    }

    case "leaderboard": {
      const lb = (await store.get("leaderboard", { type: "json" })) || { list: {} };
      let me = null;
      const p = verify(sec, body.token);
      const arr = Object.entries(lb.list).sort((a, b) => b[1].sec - a[1].sec).map(([uid, x], i) => ({ rank: i + 1, nick: x.nick, sec: x.sec, me: !!(p && p.uid === uid) }));
      if (p) me = arr.find((x) => x.me) || null;
      return { top: arr.slice(0, 50), me, total: arr.length };
    }

    default: fail(400, "Неизвестное действие");
  }
}

function roomInfo(m) {
  return { code: m.code, name: m.name, host: m.host, hostNick: m.hostNick, max: m.max, private: !!m.private, players: activePlayers(m) };
}

// ---------- точка входа Netlify (Functions v2)
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST, OPTIONS" };

export default async (req, context) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return Response.json({ ok: true, app: "GeoFront Online" }, { headers: CORS });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Плохой запрос" }, { status: 400, headers: CORS }); }
  try {
    const { getStore } = await import("@netlify/blobs");
    const store = getStore({ name: "geofront", consistency: "strong" });
    const out = await handle(body, { store, env: { GF_SECRET: process.env.GF_SECRET, OWNER_EMAIL: process.env.OWNER_EMAIL }, ip: context && context.ip });
    return Response.json(out, { headers: CORS });
  } catch (e) {
    const code = e instanceof HttpError ? e.code : 500;
    if (code === 500) console.error(e);
    return Response.json({ error: e instanceof HttpError ? e.message : "Ошибка сервера" }, { status: code, headers: CORS });
  }
};

export const config = { path: "/api" };
