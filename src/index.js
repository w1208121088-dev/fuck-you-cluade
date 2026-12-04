import { DurableObject } from "cloudflare:workers";
import { GUNS, AMMO, allCatalogItems } from "./catalog.js";

const VERSION = "v2.1-final-currency-system";
const SESSION_COOKIE = "gz_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PASSWORD_ITERATIONS = 100_000; // Cloudflare Workers-compatible baseline; per-account iterations are stored for future upgrades.
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_LOCK_MS = 15 * 60 * 1000;
const STARTING_CASH = 50000;
const STARTING_USD = 0;
const EXCHANGE_RATE_CASH_PER_USD = 7;
const DRIFT_INTERVAL_MS = 10_000;
const MARKET_EVENT_INTERVAL_MS = 2 * 60 * 60 * 1000;

const STONES_BASE = {
  "蓝水（水合二氧化铱）": 70000,
  "金": 21000,
  "银": 3500,
  "镍": 9000,
  "钨": 8500,
  "钴": 7800,
  "钛": 6200,
  "铬": 2700,
  "铜": 2200,
  "铝": 1800,
  "锌": 2500,
  "锡": 3000,
  "钼": 2600,
  "稀土磁材": 6500,
  "碳纤维": 4700,
  "凯夫拉": 4300,
  "铍铜": 5200,
  "因瓦合金": 5600,
  "哈氏合金": 7800,
  "因科镍合金": 7200,
  "超高强钢": 5100,
  "有色水晶": 1700,
};

const RABBITS_BASE = {
  "雪怪兔": { price: 950, desc: "过于夸张的大兔脚。" },
  "圣花兔": { price: 777, desc: "缝纫机头缠绕着荆棘的兔子。" },
  "三角洲兔": { price: 771, desc: "背上有A字红色标记的网格毛色兔子。" },
  "海豹兔": { price: 816, desc: "有大胡子和纹身的兔子。" },
  '"水"兔': { price: 848, desc: "全身都像泡在低饱和像素中的兔子。" },
  "素子兔": { price: 899, desc: "全身机械的兔子，能像祈臣一样隐身。" },
  "火锅兔": { price: 500, desc: "毛色像火锅一般。" },
  "烩面兔": { price: 377, desc: "毛色长短不均，像白汤中的面条。" },
  "生煎兔": { price: 634, desc: "太过哈韩，有高丽旗纹身的兔子。" },
  "主任兔": { price: 400, desc: "脾气暴躁的兔子，爱国之心毋庸置疑。" },
  "花旗兔": { price: 177, desc: "不要对它说俄语。" },
  "太子兔": { price: 266, desc: "全身被阴影覆盖，只能看到剪影的神秘兔子。" },
  "千禧年": { price: 200, desc: "头部有个电子屏，显示hello world。" },
  "法官兔": { price: 333, desc: "赵志先生。" },
  "清华兔": { price: 348, desc: "穿着中山装的兔子。" },
};

function allItems() {
  return [
    ...Object.keys(STONES_BASE).map((item) => ({ category: "stones", item, base: STONES_BASE[item] })),
    ...Object.keys(RABBITS_BASE).map((item) => ({ category: "rabbits", item, base: RABBITS_BASE[item].price })),
  ];
}

function randomDriftNumber() {
  return Math.random() * 0.04 - 0.02;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function catalogInventoryKeys(market) {
  return (market === "guns" ? GUNS : AMMO).map((item) => item.id);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/websocket" || url.pathname.startsWith("/api/")) {
      const id = env.MARKET.idFromName("global-market");
      try {
        return await env.MARKET.get(id).fetch(request);
      } catch (error) {
        const reference = `WK-${Date.now().toString(36).toUpperCase()}`;
        console.error(`[${reference}] Worker->Durable Object dispatch failed`, error?.stack || error);
        if (url.pathname.startsWith("/api/")) {
          return jsonResponse({ error: `账户服务暂时不可用。错误编号：${reference}。`, reference }, 500);
        }
        return new Response(`Internal Server Error (${reference})`, { status: 500 });
      }
    }
    return env.ASSETS.fetch(request);
  },
};

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function derivePassword(password, salt, iterations = PASSWORD_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

function readCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

export class MarketDurableObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
    this.sql = ctx.storage.sql;

    this.ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS players (
          player_id TEXT PRIMARY KEY,
          cash REAL NOT NULL,
          dollars REAL NOT NULL DEFAULT 0,
          stones TEXT NOT NULL,
          rabbits TEXT NOT NULL,
          guns TEXT NOT NULL DEFAULT '{}',
          ammo TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS market_items (
          category TEXT NOT NULL,
          item TEXT NOT NULL,
          price REAL NOT NULL,
          PRIMARY KEY (category, item)
        );

        CREATE TABLE IF NOT EXISTS catalog_market (
          market TEXT NOT NULL,
          item_id TEXT NOT NULL,
          price REAL,
          base_price REAL,
          stock INTEGER NOT NULL,
          initial_stock INTEGER NOT NULL,
          locked INTEGER NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'CASH',
          PRIMARY KEY (market, item_id)
        );

        CREATE TABLE IF NOT EXISTS meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS accounts (
          account_id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL,
          username_norm TEXT NOT NULL UNIQUE,
          player_id TEXT NOT NULL UNIQUE,
          password_salt TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          password_iterations INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS account_sessions (
          token_hash TEXT PRIMARY KEY,
          account_id INTEGER NOT NULL,
          expires_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_account_sessions_account ON account_sessions(account_id);

        CREATE TABLE IF NOT EXISTS account_trades (
          trade_id INTEGER PRIMARY KEY AUTOINCREMENT,
          account_id INTEGER NOT NULL,
          category TEXT NOT NULL,
          item_id TEXT NOT NULL,
          item_name TEXT NOT NULL,
          side TEXT NOT NULL,
          quantity REAL NOT NULL,
          unit_price REAL NOT NULL,
          total REAL NOT NULL,
          cash_after REAL NOT NULL,
          currency TEXT NOT NULL DEFAULT 'CASH',
          dollars_after REAL NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_account_trades_history ON account_trades(account_id, created_at DESC, trade_id DESC);

        CREATE TABLE IF NOT EXISTS auth_limits (
          bucket_key TEXT PRIMARY KEY,
          failures INTEGER NOT NULL,
          window_start INTEGER NOT NULL,
          locked_until INTEGER NOT NULL DEFAULT 0
        );
      `);

      // Forward-compatible migration for players created by earlier versions.
      const playerColumns = new Set(
        this.sql.exec(`PRAGMA table_info(players)`).toArray().map((column) => column.name),
      );
      if (!playerColumns.has("guns")) {
        this.sql.exec(`ALTER TABLE players ADD COLUMN guns TEXT NOT NULL DEFAULT '{}'`);
      }
      if (!playerColumns.has("ammo")) {
        this.sql.exec(`ALTER TABLE players ADD COLUMN ammo TEXT NOT NULL DEFAULT '{}'`);
      }
      if (!playerColumns.has("dollars")) {
        this.sql.exec(`ALTER TABLE players ADD COLUMN dollars REAL NOT NULL DEFAULT 0`);
        if (playerColumns.has("usd")) this.sql.exec(`UPDATE players SET dollars = COALESCE(usd, 0)`);
      }
      const tradeColumns = new Set(this.sql.exec(`PRAGMA table_info(account_trades)`).toArray().map((column) => column.name));
      if (!tradeColumns.has("currency")) this.sql.exec(`ALTER TABLE account_trades ADD COLUMN currency TEXT NOT NULL DEFAULT 'CASH'`);
      if (!tradeColumns.has("dollars_after")) {
        this.sql.exec(`ALTER TABLE account_trades ADD COLUMN dollars_after REAL NOT NULL DEFAULT 0`);
        if (tradeColumns.has("usd_after")) this.sql.exec(`UPDATE account_trades SET dollars_after = COALESCE(usd_after, 0)`);
      }
      const catalogColumns = new Set(this.sql.exec(`PRAGMA table_info(catalog_market)`).toArray().map((column) => column.name));
      if (!catalogColumns.has("currency")) {
        this.sql.exec(`ALTER TABLE catalog_market ADD COLUMN currency TEXT NOT NULL DEFAULT 'CASH'`);
        for (const item of allCatalogItems()) {
          if (item.currency === "USD") {
            this.sql.exec(`UPDATE catalog_market SET price = CASE WHEN price IS NULL THEN NULL ELSE price / 3.0 END, base_price = CASE WHEN base_price IS NULL THEN NULL ELSE base_price / 3.0 END, currency = 'USD' WHERE market = ? AND item_id = ?`, item.market, item.id);
          } else {
            this.sql.exec(`UPDATE catalog_market SET currency = 'CASH' WHERE market = ? AND item_id = ?`, item.market, item.id);
          }
        }
      }

      const count = this.sql.exec(`SELECT COUNT(*) AS count FROM market_items`).one().count;
      if (Number(count) === 0) {
        for (const { category, item, base } of allItems()) {
          this.sql.exec(
            `INSERT INTO market_items (category, item, price) VALUES (?, ?, ?)`,
            category,
            item,
            base,
          );
        }
      }

      // Insert newly introduced guns and ammunition without resetting existing prices or stock.
      for (const item of allCatalogItems()) {
        this.sql.exec(
          `INSERT OR IGNORE INTO catalog_market
            (market, item_id, price, base_price, stock, initial_stock, locked, currency)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          item.market,
          item.id,
          item.basePrice,
          item.basePrice,
          item.stock,
          item.stock,
          item.locked ? 1 : 0,
          item.currency,
        );
      }

      const lastEvent = this.sql.exec(`SELECT value FROM meta WHERE key = 'last_event'`).toArray();
      if (lastEvent.length === 0) {
        this.sql.exec(
          `INSERT INTO meta (key, value) VALUES ('last_event', ?)`,
          String(Date.now()),
        );
      }

      if ((await this.ctx.storage.getAlarm()) == null) {
        this.ctx.storage.setAlarm(Date.now() + DRIFT_INTERVAL_MS);
      }
    });
  }

  async fetch(request) {
    try {
      return await this.routeRequest(request);
    } catch (error) {
      const reference = `DO-${Date.now().toString(36).toUpperCase()}`;
      const url = new URL(request.url);
      console.error(`[${reference}] Durable Object request failed: ${request.method} ${url.pathname}`, error?.stack || error);
      if (url.pathname.startsWith("/api/")) {
        return jsonResponse({ error: `服务器内部错误。错误编号：${reference}。`, reference }, 500);
      }
      return new Response(`Internal Server Error (${reference})`, { status: 500 });
    }
  }

  async routeRequest(request) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) return this.handleApi(request, url);
    if (url.pathname !== "/websocket") return new Response("Not found", { status: 404 });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    if (!this.isSameOrigin(request)) return new Response("Forbidden origin", { status: 403 });

    const session = await this.getSession(request);
    if (!session) return new Response("Unauthorized", { status: 401 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      accountId: Number(session.account_id),
      playerId: session.player_id,
      username: session.username,
      sessionHash: session.token_hash,
    });

    const player = this.ensurePlayer(session.player_id);
    server.send(JSON.stringify(this.marketSnapshot()));
    server.send(JSON.stringify({ type: "player", data: player }));
    server.send(JSON.stringify(this.accountSnapshot(session.account_id, session.username, session.created_at)));
    return new Response(null, { status: 101, webSocket: client });
  }

  isSameOrigin(request) {
    const origin = request.headers.get("Origin");
    return !origin || origin === new URL(request.url).origin;
  }

  async handleApi(request, url) {
    if (url.pathname === "/api/health" && request.method === "GET") {
      // Safe diagnostic: confirms DO routing and that the password KDF works in this runtime.
      // It exposes no account, market, binding, or secret data.
      try {
        const salt = new Uint8Array(16);
        crypto.getRandomValues(salt);
        await derivePassword("health-check", salt, 1000);
        return jsonResponse({ ok: true, service: "gongzhengsuo-market", version: "2.1", durableObject: true, passwordKdf: "ok" });
      } catch (error) {
        const reference = `HL-${Date.now().toString(36).toUpperCase()}`;
        console.error(`[${reference}] health diagnostic failed`, error?.stack || error);
        return jsonResponse({ ok: false, service: "gongzhengsuo-market", version: "2.1", durableObject: true, passwordKdf: "failed", reference }, 500);
      }
    }

    if (url.pathname === "/api/me" && request.method === "GET") {
      const session = await this.getSession(request);
      if (!session) return jsonResponse({ error: "尚未登录" }, 401);
      const player = this.ensurePlayer(session.player_id);
      return jsonResponse({
        account: { username: session.username, createdAt: Number(session.created_at) },
        player,
        trades: this.loadTradeHistory(session.account_id),
      });
    }

    if (url.pathname === "/api/register" && request.method === "POST") {
      if (!this.isSameOrigin(request)) return jsonResponse({ error: "请求来源不合法" }, 403);
      return this.registerAccount(request);
    }

    if (url.pathname === "/api/login" && request.method === "POST") {
      if (!this.isSameOrigin(request)) return jsonResponse({ error: "请求来源不合法" }, 403);
      return this.loginAccount(request);
    }

    if (url.pathname === "/api/logout" && request.method === "POST") {
      if (!this.isSameOrigin(request)) return jsonResponse({ error: "请求来源不合法" }, 403);
      return this.logoutAccount(request);
    }
    if (url.pathname === "/api/exchange" && request.method === "POST") {
      if (!this.isSameOrigin(request)) return jsonResponse({ error: "请求来源不合法" }, 403);
      return this.exchangeCurrency(request);
    }

    return jsonResponse({ error: "Not found" }, 404);
  }

  async parseJsonBody(request) {
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (contentLength > 8192) throw new Error("请求内容过大");
    try {
      return await request.json();
    } catch {
      throw new Error("请求格式无效");
    }
  }

  normalizeUsername(value) {
    if (typeof value !== "string") return null;
    const username = value.normalize("NFC").trim();
    const length = [...username].length;
    if (length < 2 || length > 16 || !/^[\p{L}\p{N} _.-]+$/u.test(username)) return null;
    return { username, normalized: username.toLowerCase() };
  }

  validatePassword(value) {
    if (typeof value !== "string") return false;
    const length = value.length;
    return length >= 5 && length <= 15;
  }

  async getAuthBuckets(usernameNorm, request) {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    return {
      username: await sha256Hex(`username:${usernameNorm}`),
      ip: await sha256Hex(`ip:${ip}`),
    };
  }

  isRateLimited(bucketKey) {
    const row = this.sql.exec(`SELECT locked_until FROM auth_limits WHERE bucket_key = ?`, bucketKey).toArray()[0];
    return Boolean(row && Number(row.locked_until) > Date.now());
  }

  recordAuthFailure(bucketKey, threshold) {
    const now = Date.now();
    const row = this.sql.exec(`SELECT failures, window_start FROM auth_limits WHERE bucket_key = ?`, bucketKey).toArray()[0];
    let failures = row && now - Number(row.window_start) < AUTH_WINDOW_MS ? Number(row.failures) + 1 : 1;
    const windowStart = row && now - Number(row.window_start) < AUTH_WINDOW_MS ? Number(row.window_start) : now;
    const lockedUntil = failures >= threshold ? now + AUTH_LOCK_MS : 0;
    this.sql.exec(
      `INSERT INTO auth_limits (bucket_key, failures, window_start, locked_until) VALUES (?, ?, ?, ?)
       ON CONFLICT(bucket_key) DO UPDATE SET failures=excluded.failures, window_start=excluded.window_start, locked_until=excluded.locked_until`,
      bucketKey, failures, windowStart, lockedUntil,
    );
  }

  clearAuthFailures(...keys) {
    for (const key of keys) this.sql.exec(`DELETE FROM auth_limits WHERE bucket_key = ?`, key);
  }

  async registerAccount(request) {
    let stage = "读取注册请求";
    let accountCreated = false;
    let body;
    try {
      body = await this.parseJsonBody(request);
    } catch (error) {
      return jsonResponse({ error: error.message }, 400);
    }
    try {
      const normalized = this.normalizeUsername(body?.username);
      if (!normalized) return jsonResponse({ error: "账户名需为 2–16 个汉字、字母或数字，可使用 _ 和 -" }, 400);
      if (!this.validatePassword(body?.password)) return jsonResponse({ error: "密码长度必须为 5–15 位" }, 400);

      stage = "检查账户名";
      const existing = this.sql.exec(`SELECT account_id FROM accounts WHERE username_norm = ?`, normalized.normalized).toArray()[0];
      if (existing) return jsonResponse({ error: "这个账户名已经被注册，请切换到登录" }, 409);

      stage = "生成随机盐";
      const salt = crypto.getRandomValues(new Uint8Array(16));
      stage = "导入密码凭据";
      const passwordKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(body.password), "PBKDF2", false, ["deriveBits"]);
      stage = "PBKDF2 密钥派生";
      const passwordBits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" },
        passwordKey,
        256,
      );
      const passwordHash = new Uint8Array(passwordBits);
      // Legacy player records had no passwords. The first account registration using
      // the same player name adopts that old profile so existing balances/holdings survive.
      stage = "查找旧玩家档案";
      const legacyPlayer = this.sql.exec(
        `SELECT player_id FROM players WHERE player_id = ? COLLATE NOCASE LIMIT 1`,
        normalized.username,
      ).toArray()[0];
      const playerId = legacyPlayer?.player_id || `account_${crypto.randomUUID()}`;
      const now = Date.now();

      stage = "写入账户";
      try {
        this.sql.exec(
          `INSERT INTO accounts (username, username_norm, player_id, password_salt, password_hash, password_iterations, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          normalized.username,
          normalized.normalized,
          playerId,
          base64Url(salt),
          base64Url(passwordHash),
          PASSWORD_ITERATIONS,
          now,
        );
        accountCreated = true;
      } catch (error) {
        if (/UNIQUE constraint failed/i.test(String(error?.message || error))) {
          return jsonResponse({ error: "这个账户名或旧玩家档案已被绑定，请改用登录或联系管理员" }, 409);
        }
        throw error;
      }

      stage = "初始化玩家档案";
      const account = this.sql.exec(`SELECT account_id FROM accounts WHERE username_norm = ?`, normalized.normalized).toArray()[0];
      if (!account) throw new Error("账户写入后无法读取 account_id");
      this.ensurePlayer(playerId);

      stage = "创建登录会话";
      return await this.createSessionResponse(Number(account.account_id), normalized.username, playerId, now, "注册成功");
    } catch (error) {
      const reference = `REG-${Date.now().toString(36).toUpperCase()}`;
      console.error(`[${reference}] account registration failed at stage: ${stage}`, error?.stack || error);
      const message = accountCreated
        ? `账户资料可能已创建，但后续步骤失败。请先切换到登录页面尝试登录；若仍失败，请将错误编号 ${reference} 发给管理员。`
        : `注册服务发生内部错误（${stage}）。错误编号：${reference}。请将此编号发给管理员。`;
      return jsonResponse({ error: message, reference, stage }, 500);
    }
  }

  async loginAccount(request) {
    let body;
    try { body = await this.parseJsonBody(request); }
    catch (error) { return jsonResponse({ error: error.message }, 400); }

    const normalized = this.normalizeUsername(body?.username);
    if (!normalized || typeof body?.password !== "string" || body.password.length > 128) {
      return jsonResponse({ error: "账户名或密码错误" }, 401);
    }

    const buckets = await this.getAuthBuckets(normalized.normalized, request);
    if (this.isRateLimited(buckets.username) || this.isRateLimited(buckets.ip)) {
      return jsonResponse({ error: "登录尝试过多，请 15 分钟后再试" }, 429);
    }

    const account = this.sql.exec(
      `SELECT account_id, username, player_id, password_salt, password_hash, password_iterations, created_at
       FROM accounts WHERE username_norm = ?`,
      normalized.normalized,
    ).toArray()[0];

    // Perform a dummy PBKDF2 derivation for unknown users to reduce username enumeration.
    const salt = account ? fromBase64Url(account.password_salt) : new Uint8Array(16).fill(23);
    const actualHash = await derivePassword(body.password, salt, account ? Number(account.password_iterations) : PASSWORD_ITERATIONS);
    const expectedHash = account ? fromBase64Url(account.password_hash) : new Uint8Array(32).fill(91);
    const valid = Boolean(account && safeEqual(actualHash, expectedHash));

    if (!valid) {
      this.recordAuthFailure(buckets.username, 8);
      this.recordAuthFailure(buckets.ip, 20);
      return jsonResponse({ error: "账户名或密码错误" }, 401);
    }

    this.clearAuthFailures(buckets.username, buckets.ip);
    this.ensurePlayer(account.player_id);
    return this.createSessionResponse(
      Number(account.account_id), account.username, account.player_id, Number(account.created_at), "登录成功",
    );
  }

  async createSessionResponse(accountId, username, playerId, createdAt, message) {
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = base64Url(tokenBytes);
    const tokenHash = await sha256Hex(token);
    const now = Date.now();
    const expiresAt = now + SESSION_TTL_MS;
    this.sql.exec(`DELETE FROM account_sessions WHERE expires_at <= ?`, now);
    this.sql.exec(
      `INSERT INTO account_sessions (token_hash, account_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
      tokenHash, accountId, expiresAt, now,
    );
    const cookie = `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
    return jsonResponse({ ok: true, message, account: { username, createdAt } }, 200, { "Set-Cookie": cookie });
  }

  async getSession(request) {
    const token = readCookie(request, SESSION_COOKIE);
    if (!token || token.length > 128) return null;
    const tokenHash = await sha256Hex(token);
    const row = this.sql.exec(
      `SELECT s.token_hash, s.account_id, s.expires_at, a.username, a.player_id, a.created_at
       FROM account_sessions s JOIN accounts a ON a.account_id = s.account_id
       WHERE s.token_hash = ?`,
      tokenHash,
    ).toArray()[0];
    if (!row || Number(row.expires_at) <= Date.now()) {
      if (row) this.sql.exec(`DELETE FROM account_sessions WHERE token_hash = ?`, tokenHash);
      return null;
    }
    return row;
  }

  async logoutAccount(request) {
    const token = readCookie(request, SESSION_COOKIE);
    if (token) {
      const tokenHash = await sha256Hex(token);
      const session = this.sql.exec(`SELECT account_id FROM account_sessions WHERE token_hash = ?`, tokenHash).toArray()[0];
      this.sql.exec(`DELETE FROM account_sessions WHERE token_hash = ?`, tokenHash);
      if (session) {
        for (const ws of this.ctx.getWebSockets()) {
          const attachment = ws.deserializeAttachment();
          if (attachment?.sessionHash === tokenHash) {
            try { ws.close(4001, "Logged out"); } catch { /* already closed */ }
          }
        }
      }
    }
    const cookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
    return jsonResponse({ ok: true }, 200, { "Set-Cookie": cookie });
  }

  accountSnapshot(accountId, username, createdAt) {
    return {
      type: "account_snapshot",
      account: { username, createdAt: Number(createdAt) },
      trades: this.loadTradeHistory(accountId),
    };
  }

  loadTradeHistory(accountId) {
    return this.sql.exec(
      `SELECT trade_id, category, item_id, item_name, side, quantity, unit_price, total, cash_after, currency, dollars_after, created_at
       FROM account_trades WHERE account_id = ? ORDER BY created_at DESC, trade_id DESC LIMIT 100`,
      accountId,
    ).toArray().map((row) => ({
      id: Number(row.trade_id), category: row.category, itemId: row.item_id, itemName: row.item_name,
      side: row.side, quantity: Number(row.quantity), unitPrice: Number(row.unit_price),
      total: Number(row.total), cashAfter: Number(row.cash_after), currency: row.currency || "CASH",
      dollarsAfter: Number(row.dollars_after || 0), createdAt: Number(row.created_at),
    }));
  }

  recordTrade(accountId, category, itemId, itemName, side, quantity, unitPrice, total, currency, player) {
    this.sql.exec(
      `INSERT INTO account_trades
        (account_id, category, item_id, item_name, side, quantity, unit_price, total, cash_after, currency, dollars_after, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      accountId, category, String(itemId), itemName, side, quantity, unitPrice, total,
      player.cash, currency, player.dollars || 0, Date.now(),
    );
  }

  async exchangeCurrency(request) {
    const session = await this.getSession(request);
    if (!session) return jsonResponse({ error: "登录状态已失效，请重新登录" }, 401);
    let body;
    try { body = await this.parseJsonBody(request); }
    catch (error) { return jsonResponse({ error: error.message }, 400); }
    const direction = body?.direction;
    const raw = Number(body?.amount);
    if (!Number.isFinite(raw) || raw < 0.01 || raw > 10000000) return jsonResponse({ error: "兑换金额必须在 0.01 至 10,000,000 美元之间" }, 400);
    const usd = Math.round((raw + Number.EPSILON) * 100) / 100;
    if (Math.abs(usd - raw) > 0.000001) return jsonResponse({ error: "兑换金额最多保留两位小数" }, 400);
    const cash = Math.round(usd * EXCHANGE_RATE_CASH_PER_USD * 100) / 100;
    const player = this.ensurePlayer(session.player_id);
    if (direction === "cash_to_usd") {
      if (player.cash + 0.000001 < cash) return jsonResponse({ error: `钞余额不足：兑换 $${usd.toFixed(2)} 需要 ${cash.toFixed(2)} 钞` }, 400);
      player.cash = Math.round((player.cash - cash) * 100) / 100;
      player.dollars = Math.round((player.dollars + usd) * 100) / 100;
      this.recordTrade(Number(session.account_id), "exchange", "cash_to_usd", "钞兑换美元", "exchange", usd, EXCHANGE_RATE_CASH_PER_USD, cash, "CASH", player);
    } else if (direction === "usd_to_cash") {
      if (player.dollars + 0.000001 < usd) return jsonResponse({ error: `美元余额不足：当前只有 $${Number(player.dollars).toFixed(2)}` }, 400);
      player.dollars = Math.round((player.dollars - usd) * 100) / 100;
      player.cash = Math.round((player.cash + cash) * 100) / 100;
      this.recordTrade(Number(session.account_id), "exchange", "usd_to_cash", "美元兑换钞", "exchange", usd, 1, usd, "USD", player);
    } else return jsonResponse({ error: "未知兑换方向" }, 400);
    this.savePlayer(session.player_id, player);
    return jsonResponse({ ok: true, message: direction === "cash_to_usd" ? `兑换成功：-${cash.toFixed(2)} 钞，+$${usd.toFixed(2)}` : `兑换成功：-$${usd.toFixed(2)}，+${cash.toFixed(2)} 钞`, player, trades: this.loadTradeHistory(Number(session.account_id)) });
  }

  sendAccountSnapshot(ws, accountId, username) {
    const row = this.sql.exec(`SELECT created_at FROM accounts WHERE account_id = ?`, accountId).toArray()[0];
    if (row) ws.send(JSON.stringify(this.accountSnapshot(accountId, username, row.created_at)));
  }
  async alarm() {
    try {
      this.applyRandomDrift();

      const lastEvent = Number(this.getMeta("last_event") ?? Date.now());
      const now = Date.now();
      if (now - lastEvent >= MARKET_EVENT_INTERVAL_MS) {
        this.applyMarketEvent();
        this.setMeta("last_event", String(now));
      }

      this.broadcast(JSON.stringify(this.marketSnapshot()));
    } catch (error) {
      console.error("market alarm failed", error);
    } finally {
      this.ctx.storage.setAlarm(Date.now() + DRIFT_INTERVAL_MS);
    }
  }

  async webSocketMessage(ws, message) {
    const connection = ws.deserializeAttachment();
    const playerId = connection?.playerId;
    const accountId = Number(connection?.accountId);
    if (!playerId || !Number.isFinite(accountId) || accountId <= 0 || !connection?.sessionHash) {
      try { ws.close(4001, "Invalid account session"); } catch {}
      return;
    }
    const activeSession = this.sql.exec(
      `SELECT account_id, expires_at FROM account_sessions WHERE token_hash = ?`,
      connection.sessionHash,
    ).toArray()[0];
    if (!activeSession || Number(activeSession.account_id) !== accountId || Number(activeSession.expires_at) <= Date.now()) {
      try { ws.close(4001, "Session expired"); } catch {}
      return;
    }

    let msg;
    try {
      msg = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      ws.send(JSON.stringify({ type: "error", msg: "无效的消息格式" }));
      return;
    }

    if (msg?.action === "buy") {
      await this.handleTrade(ws, playerId, accountId, connection.username, msg, true);
    } else if (msg?.action === "sell") {
      await this.handleTrade(ws, playerId, accountId, connection.username, msg, false);
    }
  }

  webSocketClose(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch {
      // Socket may already be closed.
    }
  }

  webSocketError(ws, error) {
    console.error("WebSocket error", error);
    try {
      ws.close(1011, "WebSocket error");
    } catch {
      // Socket may already be closed.
    }
  }

  getMeta(key) {
    return this.sql.exec(`SELECT value FROM meta WHERE key = ?`, key).toArray()[0]?.value ?? null;
  }

  setMeta(key, value) {
    this.sql.exec(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      key,
      value,
    );
  }

  marketSnapshot() {
    const rows = this.sql
      .exec(`SELECT category, item, price FROM market_items ORDER BY rowid`)
      .toArray();

    const stones = {};
    const rabbits = {};
    for (const row of rows) {
      if (row.category === "stones") stones[row.item] = Number(row.price);
      if (row.category === "rabbits") rabbits[row.item] = Number(row.price);
    }

    const catalogRows = this.sql.exec(`SELECT * FROM catalog_market`).toArray();
    const catalogState = new Map(catalogRows.map((row) => [`${row.market}:${row.item_id}`, row]));
    const guns = { shotgun: [], rifle: [], pistol: [] };
    const ammo = { shotgun: [], rifle: [], pistol: [] };

    for (const definition of GUNS) {
      const row = catalogState.get(`guns:${definition.id}`);
      if (!row) continue;
      guns[definition.category].push({
        ...definition,
        price: row.price == null ? null : Number(row.price),
        currency: row.currency || definition.currency || "CASH",
        stock: Number(row.stock),
        locked: Boolean(row.locked),
      });
    }
    for (const definition of AMMO) {
      const row = catalogState.get(`ammo:${definition.id}`);
      if (!row) continue;
      ammo[definition.category].push({
        ...definition,
        price: row.price == null ? null : Number(row.price),
        currency: row.currency || definition.currency || "CASH",
        stock: Number(row.stock),
        locked: Boolean(row.locked),
      });
    }

    return { type: "market", stones, rabbits, guns, ammo };
  }

  getPrice(category, item) {
    return this.sql
      .exec(`SELECT price FROM market_items WHERE category = ? AND item = ?`, category, item)
      .toArray()[0]?.price;
  }

  setPrice(category, item, price) {
    this.sql.exec(
      `UPDATE market_items SET price = ? WHERE category = ? AND item = ?`,
      price,
      category,
      item,
    );
  }

  getBasePrice(category, item) {
    if (category === "stones") return STONES_BASE[item];
    if (category === "rabbits") return RABBITS_BASE[item]?.price;
    return undefined;
  }

  loadPlayer(playerId) {
    const row = this.sql
      .exec(`SELECT cash, dollars, stones, rabbits, guns, ammo FROM players WHERE player_id = ?`, playerId)
      .toArray()[0];
    if (!row) return null;
    return {
      cash: Number(row.cash),
      dollars: Number(row.dollars || 0),
      stones: JSON.parse(row.stones),
      rabbits: JSON.parse(row.rabbits),
      guns: JSON.parse(row.guns || "{}"),
      ammo: JSON.parse(row.ammo || "{}"),
    };
  }

  savePlayer(playerId, player) {
    this.sql.exec(
      `INSERT INTO players (player_id, cash, dollars, stones, rabbits, guns, ammo)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         cash=excluded.cash,
         dollars=excluded.dollars,
         stones=excluded.stones,
         rabbits=excluded.rabbits,
         guns=excluded.guns,
         ammo=excluded.ammo`,
      playerId,
      player.cash,
      player.dollars || 0,
      JSON.stringify(player.stones),
      JSON.stringify(player.rabbits),
      JSON.stringify(player.guns),
      JSON.stringify(player.ammo),
    );
  }

  ensurePlayer(playerId) {
    const existing = this.loadPlayer(playerId);
    if (existing) {
      let changed = false;
      if (!Number.isFinite(existing.dollars)) { existing.dollars = 0; changed = true; }
      for (const item of Object.keys(STONES_BASE)) {
        if (!(item in existing.stones)) { existing.stones[item] = 0; changed = true; }
      }
      for (const item of Object.keys(RABBITS_BASE)) {
        if (!(item in existing.rabbits)) { existing.rabbits[item] = 0; changed = true; }
      }
      for (const item of catalogInventoryKeys("guns")) {
        if (!(item in existing.guns)) { existing.guns[item] = 0; changed = true; }
      }
      for (const item of catalogInventoryKeys("ammo")) {
        if (!(item in existing.ammo)) { existing.ammo[item] = 0; changed = true; }
      }
      if (changed) this.savePlayer(playerId, existing);
      return existing;
    }

    const player = {
      cash: STARTING_CASH,
      dollars: STARTING_USD,
      stones: Object.fromEntries(Object.keys(STONES_BASE).map((item) => [item, 0])),
      rabbits: Object.fromEntries(Object.keys(RABBITS_BASE).map((item) => [item, 0])),
      guns: Object.fromEntries(catalogInventoryKeys("guns").map((item) => [item, 0])),
      ammo: Object.fromEntries(catalogInventoryKeys("ammo").map((item) => [item, 0])),
    };
    this.savePlayer(playerId, player);
    return player;
  }

  applyRandomDrift() {
    for (const { category, item, base } of allItems()) {
      const price = Number(this.getPrice(category, item));
      const meanReversion = ((base - price) / base) * 0.003;
      const next = price * (1 + randomDriftNumber() + meanReversion);
      this.setPrice(category, item, this.clampPrice(next, base));
    }

    const rows = this.sql.exec(`SELECT market, item_id, price, base_price, stock, initial_stock, locked FROM catalog_market`).toArray();
    for (const row of rows) {
      if (row.locked || row.price == null || row.base_price == null) continue;
      const base = Number(row.base_price);
      const price = Number(row.price);
      const meanReversion = ((base - price) / base) * 0.003;
      const stockRatio = Number(row.initial_stock) > 0 ? Number(row.stock) / Number(row.initial_stock) : 1;
      const scarcity = Math.max(0, 0.20 - stockRatio) * 0.006;
      const next = price * (1 + randomDriftNumber() + meanReversion + scarcity);
      this.setCatalogPrice(row.market, row.item_id, this.clampPrice(next, base));
    }
  }

  applyMarketEvent() {
    const legacy = allItems().map((item) => ({ kind: "legacy", ...item }));
    const catalogue = this.sql.exec(`SELECT market, item_id, price, base_price, locked FROM catalog_market`).toArray()
      .filter((row) => !row.locked && row.price != null && row.base_price != null)
      .map((row) => ({ kind: "catalog", ...row }));
    const candidates = [...legacy, ...catalogue];
    const chosen = candidates.sort(() => Math.random() - 0.5).slice(0, Math.min(5, candidates.length));

    for (const entry of chosen) {
      const direction = Math.random() < 0.5 ? 1 : -1;
      const magnitude = randomBetween(0.10, 0.40);
      if (entry.kind === "legacy") {
        const price = Number(this.getPrice(entry.category, entry.item));
        this.setPrice(entry.category, entry.item, this.clampPrice(price * (1 + direction * magnitude), entry.base));
      } else {
        const base = Number(entry.base_price);
        const price = Number(entry.price);
        this.setCatalogPrice(entry.market, entry.item_id, this.clampPrice(price * (1 + direction * magnitude), base));
      }
    }
  }

  clampPrice(price, base) {
    return Math.round(Math.max(base * 0.2, Math.min(base * 5.0, price)) * 100) / 100;
  }

  applyPriceImpact(category, item, qty, isBuy) {
    const base = this.getBasePrice(category, item) ?? 1;
    const impact = Math.min((qty / base) * 0.8, 0.15);
    const factor = 1 + (isBuy ? impact : -impact);
    const current = Number(this.getPrice(category, item));
    this.setPrice(category, item, this.clampPrice(current * factor, base));
  }

  getCatalogRow(market, itemId) {
    return this.sql.exec(
      `SELECT market, item_id, price, base_price, stock, initial_stock, locked, currency
       FROM catalog_market WHERE market = ? AND item_id = ?`,
      market,
      itemId,
    ).toArray()[0] ?? null;
  }

  setCatalogPrice(market, itemId, price) {
    this.sql.exec(
      `UPDATE catalog_market SET price = ? WHERE market = ? AND item_id = ?`,
      price,
      market,
      itemId,
    );
  }

  applyCatalogPriceImpact(row, qty, isBuy, newStock) {
    const base = Number(row.base_price);
    const current = Number(row.price);
    const initial = Math.max(1, Number(row.initial_stock));
    const volumeImpact = Math.min(0.02 + (qty / initial) * 0.10, 0.16);
    const stockRatio = newStock / initial;
    const scarcityImpact = Math.max(0, 0.20 - stockRatio) * 0.12;
    const factor = isBuy
      ? 1 + volumeImpact + scarcityImpact
      : 1 - volumeImpact - Math.min(Math.max(0, stockRatio - 1) * 0.015, 0.05);
    this.setCatalogPrice(row.market, row.item_id, this.clampPrice(current * factor, base));
  }

  async handleTrade(ws, playerId, accountId, username, msg, isBuy) {
    const category = msg?.category;
    if (category === "guns" || category === "ammo") {
      this.handleCatalogTrade(ws, playerId, accountId, username, msg, isBuy, category);
      return;
    }

    let qty = Number(msg?.qty ?? 0);
    const item = msg?.item;
    if (!Number.isFinite(qty) || qty <= 0) {
      ws.send(JSON.stringify({ type: "error", msg: "数量必须大于0" }));
      return;
    }
    if (category !== "stones" && category !== "rabbits") {
      ws.send(JSON.stringify({ type: "error", msg: "未知品类" }));
      return;
    }
    if (category === "rabbits") qty = Math.trunc(qty);

    const price = this.getPrice(category, item);
    const base = this.getBasePrice(category, item);
    if (price == null || base == null) {
      ws.send(JSON.stringify({ type: "error", msg: "未知商品" }));
      return;
    }

    const player = this.ensurePlayer(playerId);
    const total = Number(price) * qty;
    if (isBuy) {
      if (player.cash < total) {
        ws.send(JSON.stringify({ type: "error", msg: `钞不够，需要 ${total.toFixed(0)} 钞，你只有 ${player.cash.toFixed(0)} 钞` }));
        return;
      }
      player.cash -= total;
      player[category][item] = (player[category][item] ?? 0) + qty;
    } else {
      const holding = Number(player[category][item] ?? 0);
      if (holding < qty) {
        ws.send(JSON.stringify({ type: "error", msg: `持仓不足，你只有 ${holding}` }));
        return;
      }
      player.cash += total;
      player[category][item] = holding - qty;
    }

    this.applyPriceImpact(category, item, qty, isBuy);
    this.savePlayer(playerId, player);
    this.recordTrade(accountId, category, item, item, isBuy ? "buy" : "sell", qty, Number(price), total, "CASH", player);

    const actionWord = isBuy ? "买入" : "卖出";
    ws.send(JSON.stringify({
      type: "trade_ok",
      msg: `${actionWord} ${item} ×${qty}，成交价 ${Number(price).toFixed(0)} 钞/单位，合计 ${total.toFixed(0)} 钞`,
      data: player,
    }));
    this.sendAccountSnapshot(ws, accountId, username);
    this.broadcast(JSON.stringify(this.marketSnapshot()));
  }

  handleCatalogTrade(ws, playerId, accountId, username, msg, isBuy, market) {
    const itemId = String(msg?.item ?? "");
    const qtyRaw = Number(msg?.qty ?? 0);
    const qty = Math.trunc(qtyRaw);
    if (!Number.isFinite(qtyRaw) || qty <= 0 || qty !== qtyRaw) {
      ws.send(JSON.stringify({ type: "error", msg: "枪械和弹药数量必须为正整数" }));
      return;
    }

    const definition = (market === "guns" ? GUNS : AMMO).find((entry) => entry.id === itemId);
    const row = this.getCatalogRow(market, itemId);
    if (!definition || !row) {
      ws.send(JSON.stringify({ type: "error", msg: "未知商品" }));
      return;
    }
    if (row.locked || row.price == null) {
      ws.send(JSON.stringify({ type: "error", msg: `🔒 ${definition.name}：${definition.lockReason || "暂不可交易"}` }));
      return;
    }

    const price = Number(row.price);
    const currency = row.currency === "USD" ? "USD" : "CASH";
    const walletKey = currency === "USD" ? "dollars" : "cash";
    const currencyLabel = currency === "USD" ? "美元" : "钞";
    const currencySymbol = currency === "USD" ? "$" : "钞";
    const stock = Number(row.stock);
    if (isBuy && stock < qty) {
      ws.send(JSON.stringify({ type: "error", msg: `市场库存不足，当前仅余 ${stock} ${market === "guns" ? "支" : "发"}` }));
      return;
    }

    const player = this.ensurePlayer(playerId);
    const total = Math.round(price * qty * 100) / 100;
    if (isBuy) {
      if (Number(player[walletKey] || 0) + 0.000001 < total) {
        ws.send(JSON.stringify({ type: "error", msg: `${currencyLabel}余额不足，需要 ${currencySymbol}${total.toFixed(2)}，当前余额 ${currencySymbol}${Number(player[walletKey] || 0).toFixed(2)}` }));
        return;
      }
      player[walletKey] = Math.round((Number(player[walletKey] || 0) - total) * 100) / 100;
      player[market][itemId] = (player[market][itemId] ?? 0) + qty;
    } else {
      const holding = Number(player[market][itemId] ?? 0);
      if (holding < qty) {
        ws.send(JSON.stringify({ type: "error", msg: `持仓不足，当前只有 ${holding} ${market === "guns" ? "支" : "发"}` }));
        return;
      }
      player[walletKey] = Math.round((Number(player[walletKey] || 0) + total) * 100) / 100;
      player[market][itemId] = holding - qty;
    }

    const newStock = isBuy ? stock - qty : stock + qty;
    this.sql.exec(
      `UPDATE catalog_market SET stock = ? WHERE market = ? AND item_id = ?`,
      newStock,
      market,
      itemId,
    );
    this.applyCatalogPriceImpact(row, qty, isBuy, newStock);
    this.savePlayer(playerId, player);
    this.recordTrade(accountId, market, itemId, definition.name, isBuy ? "buy" : "sell", qty, price, total, currency, player);

    const unit = market === "guns" ? "支" : "发";
    const actionWord = isBuy ? "买入" : "卖出";
    ws.send(JSON.stringify({
      type: "trade_ok",
      msg: `${actionWord} ${definition.name} ×${qty}，成交价 ${currencySymbol}${price.toFixed(2)} / ${unit}，合计 ${currencySymbol}${total.toFixed(2)}`,
      data: player,
    }));
    this.sendAccountSnapshot(ws, accountId, username);
    this.broadcast(JSON.stringify(this.marketSnapshot()));
  }

  broadcast(message) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(message);
        } catch (error) {
          console.error("broadcast failed", error);
        }
      }
    }
  }
}

export { VERSION };
