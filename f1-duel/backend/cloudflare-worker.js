/* Cloudflare Worker backend template for F1 DUEL Global Leaderboard.
 * Bind a KV namespace named `F1_DUEL_KV` in wrangler.toml / Dashboard.
 * Routes:
 *   GET  /races -> { races: [...] }
 *   POST /races -> stores validated race record (deduped by id, keeps latest 500)
 */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const KV_KEY = "global_races_v1";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS }
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/races") {
      return json({ error: "Not found" }, 404);
    }

    if (request.method === "GET") {
      const stored = await env.F1_DUEL_KV.get(KV_KEY, "json");
      return json({ races: Array.isArray(stored) ? stored : [] });
    }

    if (request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }

      const isTimeLap = body.mode === "timelap";
      const p1 = String(body.player1 || "").trim().slice(0, 24);
      const p2 = isTimeLap ? "" : String(body.player2 || "").trim().slice(0, 24);
      if (isTimeLap ? !p1 : (!p1 || !p2 || p1.toLowerCase() === p2.toLowerCase())) {
        return json({ error: "Invalid driver names" }, 400);
      }

      const p1Laps = Array.isArray(body.player1Laps) ? body.player1Laps.map(Number).filter(n => Number.isFinite(n) && n > 0) : [];
      const p2Laps = isTimeLap ? [] : (Array.isArray(body.player2Laps) ? body.player2Laps.map(Number).filter(n => Number.isFinite(n) && n > 0) : []);
      if (!p1Laps.length || (!isTimeLap && !p2Laps.length)) {
        return json({ error: "Missing lap splits" }, 400);
      }

      const p1Total = Number(body.player1Total) || p1Laps.reduce((a, b) => a + b, 0);
      const p2Total = isTimeLap ? 0 : (Number(body.player2Total) || p2Laps.reduce((a, b) => a + b, 0));
      const record = {
        id: String(body.id || `race-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
        mode: isTimeLap ? "timelap" : "duel",
        player1: p1,
        player2: p2,
        lapCount: Number(body.lapCount) || Math.max(p1Laps.length, p2Laps.length),
        player1Laps: p1Laps,
        player2Laps: p2Laps,
        player1Total: p1Total,
        player2Total: p2Total,
        totalTime: Number(body.totalTime) || (isTimeLap ? p1Total : Math.max(p1Total, p2Total)),
        firstPlace: isTimeLap ? "" : (p1Total <= p2Total ? p1 : p2),
        secondPlace: isTimeLap ? "" : (p1Total <= p2Total ? p2 : p1),
        timestamp: Number(body.timestamp) || Date.now(),
        date: body.date || new Date().toISOString()
      };

      const existing = (await env.F1_DUEL_KV.get(KV_KEY, "json")) || [];
      if (!existing.some(r => r.id === record.id)) {
        existing.unshift(record);
        await env.F1_DUEL_KV.put(KV_KEY, JSON.stringify(existing.slice(0, 500)));
      }
      return json({ ok: true, race: record }, 201);
    }

    if (request.method === "DELETE") {
      await env.F1_DUEL_KV.put(KV_KEY, JSON.stringify([]));
      return json({ ok: true, cleared: true });
    }

    return json({ error: "Method not allowed" }, 405);
  }
};
