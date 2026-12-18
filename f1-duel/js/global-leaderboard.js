/* Global Leaderboard sync & aggregation client for F1 DUEL. */
(() => {
  const STORAGE_KEY = "f1-duel-global-config";
  const TEXTDB_BASE = "https://textdb.dev/api/data/";
  const MAX_TEXTDB_RACES = 200;

  function getDefaultConfig() {
    return Object.assign(
      {
        provider: "textdb",
        textdbKey: "bgs-nps-f1-duel-global-v1-8c4f2a9d",
        endpointUrl: "",
        supabaseAnonKey: "",
        tableName: "f1_duel_races"
      },
      window.F1GlobalConfig || {}
    );
  }

  function getConfig() {
    const base = getDefaultConfig();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object" && saved.provider) {
        return Object.assign(base, saved);
      }
    } catch (_) {}
    return base;
  }

  function saveConfig(cfg) {
    const validProviders = ["textdb", "rest", "supabase", "none"];
    const provider = validProviders.includes(cfg.provider) ? cfg.provider : "textdb";
    const def = getDefaultConfig();
    const clean = {
      provider,
      textdbKey: String(cfg.textdbKey || def.textdbKey).trim().replace(/[^a-zA-Z0-9_-]/g, "") || def.textdbKey,
      endpointUrl: String(cfg.endpointUrl || "").trim().replace(/\/+$/, ""),
      supabaseAnonKey: String(cfg.supabaseAnonKey || "").trim(),
      tableName: String(cfg.tableName || "f1_duel_races").trim() || "f1_duel_races"
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {}
    return clean;
  }

  function resetConfig() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return getConfig();
  }

  function isConfigured(cfg = getConfig()) {
    if (!cfg) return false;
    if (cfg.provider === "textdb") return Boolean(cfg.textdbKey);
    if (cfg.provider === "rest") return Boolean(cfg.endpointUrl);
    if (cfg.provider === "supabase") return Boolean(cfg.endpointUrl && cfg.supabaseAnonKey);
    return false;
  }

  function isTimeLapRecord(r) {
    return Boolean(r && (r.mode === "timelap" || (!String(r.player2 || "").trim() && Array.isArray(r.player1Laps) && r.player1Laps.length > 0)));
  }

  function isValidRaceRecord(r) {
    if (!r || !r.player1) return false;
    if (isTimeLapRecord(r)) {
      return Array.isArray(r.player1Laps) && r.player1Laps.length > 0;
    }
    return Boolean(r.player2 && r.player1.toLowerCase() !== r.player2.toLowerCase());
  }

  function normalizeRaceRecord(r) {
    const p1 = String(r.player1 || r.player_1 || "").trim();
    const p2 = String(r.player2 || r.player_2 || "").trim();
    const p1Laps = (Array.isArray(r.player1Laps) ? r.player1Laps : r.player1_laps || []).map(Number).filter(n => Number.isFinite(n) && n >= 0);
    const p2Laps = (Array.isArray(r.player2Laps) ? r.player2Laps : r.player2_laps || []).map(Number).filter(n => Number.isFinite(n) && n >= 0);
    const p1Total = Number(r.player1Total ?? r.player1_total) || p1Laps.reduce((a, b) => a + b, 0);
    const timeLap = r.mode === "timelap" || (!p2 && p1Laps.length > 0 && !p2Laps.length);
    const p2Total = timeLap ? 0 : (Number(r.player2Total ?? r.player2_total) || p2Laps.reduce((a, b) => a + b, 0));
    const timestamp = Number(r.timestamp) || Date.parse(r.date || r.created_at) || Date.now();
    return {
      id: String(r.id || `race-${timestamp}`),
      mode: timeLap ? "timelap" : "duel",
      player1: p1,
      player2: timeLap ? "" : p2,
      lapCount: Number(r.lapCount ?? r.lap_count) || Math.max(p1Laps.length, p2Laps.length, 1),
      player1Laps: p1Laps,
      player2Laps: timeLap ? [] : p2Laps,
      player1Total: p1Total,
      player2Total: p2Total,
      totalTime: Number(r.totalTime ?? r.total_time) || (timeLap ? p1Total : Math.max(p1Total, p2Total)),
      firstPlace: timeLap ? "" : String(r.firstPlace ?? r.first_place ?? (p1Total <= p2Total ? p1 : p2)),
      secondPlace: timeLap ? "" : String(r.secondPlace ?? r.second_place ?? (p1Total <= p2Total ? p2 : p1)),
      timestamp,
      date: r.date || new Date(timestamp).toISOString(),
      source: "global"
    };
  }

  function buildStandings(races) {
    const map = new Map();

    function ensureDriver(name) {
      const key = name.trim();
      if (!key) return null;
      const lookup = key.toLowerCase();
      if (!map.has(lookup)) {
        map.set(lookup, {
          name: key,
          wins: 0,
          races: 0,
          laps: [],
          bestLap: null,
          averageLap: null
        });
      }
      return map.get(lookup);
    }

    races.forEach((race) => {
      if (!race.player1) return;
      if (isTimeLapRecord(race)) {
        const d1 = ensureDriver(race.player1);
        if (!d1) return;
        d1.races += 1;
        (race.player1Laps || []).forEach(ms => {
          if (Number.isFinite(ms) && ms >= 0) d1.laps.push(ms);
        });
        return;
      }
      if (!race.player2) return;
      const d1 = ensureDriver(race.player1);
      const d2 = ensureDriver(race.player2);
      if (!d1 || !d2) return;

      d1.races += 1;
      d2.races += 1;

      if (race.firstPlace.toLowerCase() === d1.name.toLowerCase()) d1.wins += 1;
      else if (race.firstPlace.toLowerCase() === d2.name.toLowerCase()) d2.wins += 1;

      (race.player1Laps || []).forEach(ms => {
        if (Number.isFinite(ms) && ms >= 0) d1.laps.push(ms);
      });
      (race.player2Laps || []).forEach(ms => {
        if (Number.isFinite(ms) && ms >= 0) d2.laps.push(ms);
      });
    });

    const players = [...map.values()].map(d => ({
      name: d.name,
      wins: d.wins,
      races: d.races,
      bestLap: d.laps.length ? Math.min(...d.laps) : null,
      averageLap: d.laps.length ? d.laps.reduce((s, v) => s + v, 0) / d.laps.length : null
    }));

    const sortedRaces = [...races].sort((a, b) => b.timestamp - a.timestamp);
    return { players, races: sortedRaces };
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function readTextdbRaces(key) {
    const res = await fetchWithTimeout(`${TEXTDB_BASE}${encodeURIComponent(key)}`, {
      cache: "no-store"
    });
    if (!res.ok) throw new Error(`Cloud HTTP ${res.status}`);
    const raw = (await res.text()).trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.races) ? parsed.races : []);
    return list
      .map(normalizeRaceRecord)
      .filter(isValidRaceRecord);
  }

  async function writeTextdbRaces(key, races) {
    const payload = JSON.stringify({
      app: "f1-duel",
      version: 1,
      updatedAt: new Date().toISOString(),
      races: races.slice(0, MAX_TEXTDB_RACES)
    });
    const res = await fetchWithTimeout(`${TEXTDB_BASE}${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: payload
    });
    if (!res.ok) throw new Error(`Cloud save HTTP ${res.status}`);
  }

  function mergeRaceLists(existing, incoming) {
    const byId = new Map();
    [...existing, ...incoming].forEach((r) => {
      const norm = normalizeRaceRecord(r);
      if (isValidRaceRecord(norm)) {
        byId.set(norm.id, norm);
      }
    });
    return [...byId.values()]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_TEXTDB_RACES);
  }

  async function fetchGlobalChampionship() {
    const cfg = getConfig();
    if (!isConfigured(cfg)) {
      return { configured: false, provider: cfg.provider, players: [], races: [], error: null };
    }

    try {
      let rawList = [];
      if (cfg.provider === "textdb") {
        const races = await readTextdbRaces(cfg.textdbKey);
        const standings = buildStandings(races);
        return { configured: true, provider: "textdb", ...standings, error: null };
      } else if (cfg.provider === "rest") {
        const res = await fetchWithTimeout(`${cfg.endpointUrl}/races`, {
          headers: { Accept: "application/json" }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        rawList = Array.isArray(json) ? json : (Array.isArray(json.races) ? json.races : []);
      } else if (cfg.provider === "supabase") {
        const url = `${cfg.endpointUrl}/rest/v1/${encodeURIComponent(cfg.tableName)}?select=*&order=timestamp.desc&limit=500`;
        const res = await fetchWithTimeout(url, {
          headers: {
            Accept: "application/json",
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${cfg.supabaseAnonKey}`
          }
        });
        if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
        const json = await res.json();
        rawList = Array.isArray(json) ? json : [];
      }

      const races = rawList
        .map(normalizeRaceRecord)
        .filter(isValidRaceRecord);
      const standings = buildStandings(races);
      return { configured: true, provider: cfg.provider, ...standings, error: null };
    } catch (err) {
      return {
        configured: true,
        provider: cfg.provider,
        players: [],
        races: [],
        error: err && err.name === "AbortError" ? "Global leaderboard request timed out." : (err.message || "Unable to reach global leaderboard.")
      };
    }
  }

  function toSupabaseRow(race) {
    return {
      id: race.id,
      player1: race.player1,
      player2: race.player2,
      lap_count: race.lapCount,
      player1_laps: race.player1Laps,
      player2_laps: race.player2Laps,
      player1_total: race.player1Total,
      player2_total: race.player2Total,
      total_time: race.totalTime,
      first_place: race.firstPlace,
      second_place: race.secondPlace,
      timestamp: race.timestamp,
      date: race.date
    };
  }

  async function submitRace(race) {
    const cfg = getConfig();
    if (!isConfigured(cfg)) {
      return { submitted: false, reason: "not-configured" };
    }

    try {
      if (cfg.provider === "textdb") {
        const current = await readTextdbRaces(cfg.textdbKey);
        const merged = mergeRaceLists(current, [race]);
        await writeTextdbRaces(cfg.textdbKey, merged);
        return { submitted: true };
      }
      if (cfg.provider === "rest") {
        const res = await fetchWithTimeout(`${cfg.endpointUrl}/races`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(race)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return { submitted: true };
      }
      if (cfg.provider === "supabase") {
        const url = `${cfg.endpointUrl}/rest/v1/${encodeURIComponent(cfg.tableName)}`;
        const res = await fetchWithTimeout(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: cfg.supabaseAnonKey,
            Authorization: `Bearer ${cfg.supabaseAnonKey}`,
            Prefer: "resolution=ignore-duplicates,return=minimal"
          },
          body: JSON.stringify(toSupabaseRow(race))
        });
        if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
        return { submitted: true };
      }
    } catch (err) {
      return { submitted: false, reason: err.message || "network-error" };
    }
    return { submitted: false, reason: "not-configured" };
  }

  function sha256Bytes(bytes) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const msg = new Uint8Array(paddedLen);
    msg.set(bytes);
    msg[bytes.length] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const W = new Uint32Array(64);
    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
        const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) outView.setUint32(i * 4, H[i], false);
    return out;
  }

  function deriveAdminHash(password, salt, iterations) {
    const encoded = new TextEncoder().encode(`${salt}:${password}`);
    let digest = sha256Bytes(encoded);
    for (let i = 1; i < iterations; i++) {
      digest = sha256Bytes(digest);
    }
    return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
  }

  function isPasswordConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.adminSalt && cfg.adminHash);
  }

  function verifyPassword(password) {
    const cfg = getConfig();
    if (!cfg.adminSalt || !cfg.adminHash) return false;
    const iterations = Math.max(1, Number(cfg.adminIterations) || 10000);
    const candidate = deriveAdminHash(String(password || ""), cfg.adminSalt, iterations);
    const target = String(cfg.adminHash).toLowerCase();
    if (candidate.length !== target.length) return false;
    let diff = 0;
    for (let i = 0; i < candidate.length; i++) {
      diff |= candidate.charCodeAt(i) ^ target.charCodeAt(i);
    }
    return diff === 0;
  }

  async function syncLocalRaces(races, password) {
    if (!verifyPassword(password)) {
      throw new Error("Incorrect password.");
    }
    const cfg = getConfig();
    if (!isConfigured(cfg)) return { synced: 0, failed: 0, configured: false };
    const batch = (races || []).slice(0, 50);

    if (cfg.provider === "textdb") {
      try {
        const current = await readTextdbRaces(cfg.textdbKey);
        const existingIds = new Set(current.map(r => r.id));
        const newCount = batch.filter(r => !existingIds.has(r.id)).length;
        const merged = mergeRaceLists(current, batch);
        await writeTextdbRaces(cfg.textdbKey, merged);
        return { synced: newCount, failed: 0, configured: true };
      } catch (_) {
        return { synced: 0, failed: batch.length, configured: true };
      }
    }

    let synced = 0;
    let failed = 0;
    for (const race of batch) {
      const res = await submitRace(race);
      if (res.submitted) synced++;
      else failed++;
    }
    return { synced, failed, configured: true };
  }

  async function clearGlobal(password) {
    if (!verifyPassword(password)) {
      throw new Error("Incorrect password.");
    }
    const cfg = getConfig();
    if (!isConfigured(cfg)) {
      throw new Error("Global cloud leaderboard is not configured.");
    }
    if (cfg.provider === "textdb") {
      await writeTextdbRaces(cfg.textdbKey, []);
      return { cleared: true, provider: "textdb" };
    }
    if (cfg.provider === "rest") {
      const res = await fetchWithTimeout(`${cfg.endpointUrl}/races`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { cleared: true, provider: "rest" };
    }
    if (cfg.provider === "supabase") {
      const url = `${cfg.endpointUrl}/rest/v1/${encodeURIComponent(cfg.tableName)}?id=neq.`;
      const res = await fetchWithTimeout(url, {
        method: "DELETE",
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`
        }
      });
      if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
      return { cleared: true, provider: "supabase" };
    }
    throw new Error("Unsupported global provider.");
  }

  window.F1GlobalLeaderboard = {
    getConfig,
    saveConfig,
    resetConfig,
    isConfigured,
    isPasswordConfigured,
    verifyPassword,
    buildStandings,
    fetchGlobalChampionship,
    submitRace,
    syncLocalRaces,
    clearGlobal
  };
})();
