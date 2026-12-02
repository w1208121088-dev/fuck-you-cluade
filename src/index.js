import { DurableObject } from "cloudflare:workers";
import { GUNS, AMMO, allCatalogItems } from "./catalog.js";

const VERSION = "v1.2-cloudflare-armory";
const STARTING_CASH = 100000;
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

    if (url.pathname === "/websocket") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }

      const playerId = url.searchParams.get("playerId") ?? "";
      if (!playerId || playerId.length > 128) {
        return new Response("Invalid player id", { status: 400 });
      }

      const id = env.MARKET.idFromName("global-market");
      const stub = env.MARKET.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};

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
          PRIMARY KEY (market, item_id)
        );

        CREATE TABLE IF NOT EXISTS meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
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
            (market, item_id, price, base_price, stock, initial_stock, locked)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          item.market,
          item.id,
          item.basePrice,
          item.basePrice,
          item.stock,
          item.stock,
          item.locked ? 1 : 0,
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
    const url = new URL(request.url);

    if (url.pathname !== "/websocket") {
      return new Response("Not found", { status: 404 });
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }

    const playerId = url.searchParams.get("playerId") ?? "";
    if (!playerId) {
      return new Response("Missing playerId", { status: 400 });
    }

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId });

    await this.ensurePlayer(playerId);
    server.send(JSON.stringify(this.marketSnapshot()));
    server.send(JSON.stringify({ type: "player", data: this.loadPlayer(playerId) }));

    return new Response(null, { status: 101, webSocket: client });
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
    if (!playerId) {
      ws.send(JSON.stringify({ type: "error", msg: "连接状态无效，请刷新页面" }));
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
      await this.handleTrade(ws, playerId, msg, true);
    } else if (msg?.action === "sell") {
      await this.handleTrade(ws, playerId, msg, false);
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
      .exec(`SELECT cash, stones, rabbits, guns, ammo FROM players WHERE player_id = ?`, playerId)
      .toArray()[0];
    if (!row) return null;
    return {
      cash: Number(row.cash),
      stones: JSON.parse(row.stones),
      rabbits: JSON.parse(row.rabbits),
      guns: JSON.parse(row.guns || "{}"),
      ammo: JSON.parse(row.ammo || "{}"),
    };
  }

  savePlayer(playerId, player) {
    this.sql.exec(
      `INSERT INTO players (player_id, cash, stones, rabbits, guns, ammo)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         cash=excluded.cash,
         stones=excluded.stones,
         rabbits=excluded.rabbits,
         guns=excluded.guns,
         ammo=excluded.ammo`,
      playerId,
      player.cash,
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
      `SELECT market, item_id, price, base_price, stock, initial_stock, locked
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

  async handleTrade(ws, playerId, msg, isBuy) {
    const category = msg?.category;
    if (category === "guns" || category === "ammo") {
      this.handleCatalogTrade(ws, playerId, msg, isBuy, category);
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

    const actionWord = isBuy ? "买入" : "卖出";
    ws.send(JSON.stringify({
      type: "trade_ok",
      msg: `${actionWord} ${item} ×${qty}，成交价 ${Number(price).toFixed(0)} 钞/单位，合计 ${total.toFixed(0)} 钞`,
      data: player,
    }));
    this.broadcast(JSON.stringify(this.marketSnapshot()));
  }

  handleCatalogTrade(ws, playerId, msg, isBuy, market) {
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
    const stock = Number(row.stock);
    if (isBuy && stock < qty) {
      ws.send(JSON.stringify({ type: "error", msg: `市场库存不足，当前仅余 ${stock} ${market === "guns" ? "支" : "发"}` }));
      return;
    }

    const player = this.ensurePlayer(playerId);
    const total = price * qty;
    if (isBuy) {
      if (player.cash < total) {
        ws.send(JSON.stringify({ type: "error", msg: `钞不够，需要 ${total.toFixed(0)} 钞，你只有 ${player.cash.toFixed(0)} 钞` }));
        return;
      }
      player.cash -= total;
      player[market][itemId] = (player[market][itemId] ?? 0) + qty;
    } else {
      const holding = Number(player[market][itemId] ?? 0);
      if (holding < qty) {
        ws.send(JSON.stringify({ type: "error", msg: `持仓不足，你只有 ${holding} ${market === "guns" ? "支" : "发"}` }));
        return;
      }
      player.cash += total;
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

    const unit = market === "guns" ? "支" : "发";
    const actionWord = isBuy ? "买入" : "卖出";
    ws.send(JSON.stringify({
      type: "trade_ok",
      msg: `${actionWord} ${definition.name} ×${qty}，成交价 ${price.toFixed(0)} 钞/${unit}，合计 ${total.toFixed(0)} 钞`,
      data: player,
    }));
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
