#!/usr/bin/env node
/* Build-time script for GitHub Actions (encrypted environment secret F1_ADMIN_PASSWORD).
 * Reads process.env.F1_ADMIN_PASSWORD, derives a salted iterated SHA-256 hash,
 * and writes ONLY the salt + hash (never the plaintext password) into global-config.js.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const password = process.env.F1_ADMIN_PASSWORD;
if (!password) {
  console.warn("F1_ADMIN_PASSWORD is not set; skipping admin hash injection.");
  process.exit(0);
}

const ITERATIONS = 10000;
const salt = crypto.randomBytes(16).toString("hex");

function deriveHash(pwd, saltHex, iterations) {
  let digest = crypto.createHash("sha256").update(`${saltHex}:${pwd}`, "utf8").digest();
  for (let i = 1; i < iterations; i++) {
    digest = crypto.createHash("sha256").update(digest).digest();
  }
  return digest.toString("hex");
}

const hash = deriveHash(password, salt, ITERATIONS);
const configPath = path.resolve(__dirname, "..", "js", "global-config.js");

const content = `/* Global Leaderboard configuration for F1 DUEL (generated with salted admin hash). */
window.F1GlobalConfig = {
  provider: "textdb",
  textdbKey: "bgs-nps-f1-duel-global-v1-8c4f2a9d",
  endpointUrl: "",
  supabaseAnonKey: "",
  tableName: "f1_duel_races",
  adminSalt: "${salt}",
  adminHash: "${hash}",
  adminIterations: ${ITERATIONS}
};
`;

fs.writeFileSync(configPath, content, "utf8");
console.log(`Injected salted admin hash (${ITERATIONS} rounds) into ${configPath}`);
