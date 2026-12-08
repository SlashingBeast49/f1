/* IndexedDB persistence and stat rebuilding for F1 DUEL. */
(() => {
  const DB_NAME = "F1DuelChampionship";
  const DB_VERSION = 1;
  let connection;
  function openDB() {
    if (connection) return connection;
    connection = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return reject(new Error("IndexedDB is unavailable in this browser."));
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("players")) db.createObjectStore("players", { keyPath: "name" });
        if (!db.objectStoreNames.contains("races")) {
          const store = db.createObjectStore("races", { keyPath: "id" });
          store.createIndex("date", "timestamp", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open the race database."));
      request.onblocked = () => reject(new Error("Database upgrade blocked. Close other F1 DUEL tabs and retry."));
    });
    return connection;
  }
  function transactionDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Database transaction failed."));
      tx.onabort = () => reject(tx.error || new Error("Database transaction was cancelled."));
    });
  }
  async function readAll(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }
  async function writeRace(race) {
    const db = await openDB();
    const tx = db.transaction(["races", "players"], "readwrite");
    tx.objectStore("races").put(race);
    const players = tx.objectStore("players");
    [race.player1, race.player2].forEach(name => players.put({ name }));
    await transactionDone(tx);
    await rebuildPlayers();
  }
  async function rebuildPlayers() {
    const db = await openDB();
    const races = await readAll("races");
    const names = new Set();
    races.forEach(r => { names.add(r.player1); names.add(r.player2); });
    const stats = [...names].map(name => {
      const appearances = races.filter(r => r.player1 === name || r.player2 === name);
      const laps = appearances.flatMap(r => {
        const values = r.player1 === name ? r.player1Laps : r.player2Laps;
        return (values || []).map(ms => ({ ms, raceId: r.id }));
      }).filter(x => Number.isFinite(x.ms) && x.ms >= 0);
      return {
        name,
        wins: races.filter(r => r.firstPlace === name).length,
        races: appearances.length,
        bestLap: laps.length ? Math.min(...laps.map(x => x.ms)) : null,
        averageLap: laps.length ? laps.reduce((sum, x) => sum + x.ms, 0) / laps.length : null
      };
    });
    const tx = db.transaction("players", "readwrite");
    const store = tx.objectStore("players");
    store.clear();
    stats.forEach(p => store.put(p));
    await transactionDone(tx);
    return stats;
  }
  async function getChampionship() {
    const [races] = await Promise.all([readAll("races"), rebuildPlayers()]);
    const players = await readAll("players");
    races.sort((a, b) => b.timestamp - a.timestamp);
    return { races, players };
  }
  async function replaceAll(races) {
    const db = await openDB();
    const tx = db.transaction(["races", "players"], "readwrite");
    tx.objectStore("races").clear();
    tx.objectStore("players").clear();
    races.forEach(r => tx.objectStore("races").put(normalizeRace(r)));
    await transactionDone(tx);
    await rebuildPlayers();
  }
  function normalizeRace(r) {
    const p1 = String(r.player1 || "").trim(), p2 = String(r.player2 || "").trim();
    if (!p1 || !p2 || p1.toLowerCase() === p2.toLowerCase()) throw new Error("Each race must have two distinct player names.");
    const p1Laps = (r.player1Laps || []).map(Number), p2Laps = (r.player2Laps || []).map(Number);
    if (!p1Laps.length || !p2Laps.length || [...p1Laps, ...p2Laps].some(n => !Number.isFinite(n) || n < 0)) throw new Error("Each imported race must contain at least one valid lap time per player.");
    if (![p1, p2].includes(r.firstPlace) || ![p1, p2].includes(r.secondPlace) || r.firstPlace === r.secondPlace) throw new Error("Race finishing positions are invalid.");
    const timestamp = Number(r.timestamp) || Date.now();
    const p1Total = Number(r.player1Total) || p1Laps.reduce((a, b) => a + b, 0);
    const p2Total = Number(r.player2Total) || p2Laps.reduce((a, b) => a + b, 0);
    return {
      id: String(r.id || `${timestamp}-${Math.random().toString(36).slice(2)}`),
      player1: p1,
      player2: p2,
      lapCount: Number(r.lapCount) || Math.max(p1Laps.length, p2Laps.length),
      player1Laps: p1Laps,
      player2Laps: p2Laps,
      player1Total: p1Total,
      player2Total: p2Total,
      totalTime: Number(r.totalTime) || Math.max(p1Total, p2Total),
      firstPlace: r.firstPlace,
      secondPlace: r.secondPlace,
      timestamp,
      date: r.date || new Date(timestamp).toISOString()
    };
  }
  async function clearAll() {
    const db = await openDB(), tx = db.transaction(["races", "players"], "readwrite");
    tx.objectStore("races").clear(); tx.objectStore("players").clear(); await transactionDone(tx);
  }
  window.F1Database = { openDB, writeRace, getChampionship, replaceAll, clearAll, normalizeRace, rebuildPlayers };
})();