import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function loadDotEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(process.cwd(), name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match) continue;
      const value = match[2].replace(/^["']|["']$/g, "");
      if (!process.env[match[1]]) process.env[match[1]] = value;
    }
  }
}

loadDotEnv();

const { ensureSchema, isNeonConfigured, pingDatabase, saveIndexPayload, countChunks } = await import(
  "../lib/neon-db.js"
);
const { isStorageConfigured, objectExists, objectKey, putObject, deleteObject } = await import(
  "../lib/neon-storage.js"
);
const { INDEX_PATH } = await import("../lib/paths.js");

if (!isNeonConfigured()) {
  console.error("DATABASE_URL is missing");
  process.exit(1);
}

await ensureSchema();
const postgresOk = await pingDatabase();
console.log(`postgres ping: ${postgresOk ? "ok" : "fail"}`);

if (existsSync(INDEX_PATH)) {
  const payload = JSON.parse(readFileSync(INDEX_PATH, "utf8"));
  if (Array.isArray(payload.chunks) && payload.chunks.length) {
    const stats = await saveIndexPayload(payload);
    console.log(`seeded ${stats.documents} documents / ${stats.chunks} chunks`);
  }
}

const n = await countChunks();
console.log(`kb_chunks rows: ${n}`);

let storageOk = false;
if (isStorageConfigured()) {
  const key = objectKey("neon-health.txt");
  await putObject(key, Buffer.from("saflor neon storage ok", "utf8"), "text/plain");
  storageOk = await objectExists(key);
  await deleteObject(key);
  console.log(`object storage put/exists/delete: ${storageOk ? "ok" : "fail"}`);
} else {
  console.error("object storage env is missing");
}

if (!postgresOk || !storageOk || n < 1) {
  process.exit(1);
}
console.log("neon setup ok");
