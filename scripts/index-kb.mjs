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

const { buildIndex } = await import("../lib/index-kb.js");
const result = await buildIndex();
console.log(`Indexed ${result.documents} documents into ${result.chunks} chunks`);
