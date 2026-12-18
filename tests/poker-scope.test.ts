/**
 * Mission 13 scope guard: Gemini is reachable only through the server proxy.
 * Static checks over source files, so no server-only module is imported.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

const ROOT = join(__dirname, "..");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, name);
    if (statSync(join(ROOT, rel)).isDirectory()) out.push(...walk(rel));
    else if (/\.(ts|tsx)$/.test(name)) out.push(rel);
  }
  return out;
}

function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

const CLIENT_DIRS = ["components", "hooks", "types"];

describe("Mission 13 scope", () => {
  it("client code never references Gemini endpoints or keys", () => {
    for (const file of CLIENT_DIRS.flatMap(walk)) {
      const src = read(file);
      for (const banned of ["GEMINI", "generativelanguage", "x-goog-api-key", "lib/poker/gemini"]) {
        assert.ok(!src.includes(banned), `${relative(ROOT, file)} references ${banned}`);
      }
    }
  });

  it("no NEXT_PUBLIC_ Gemini variable exists anywhere in source", () => {
    for (const file of ["app", "components", "hooks", "lib", "types"].flatMap(walk)) {
      assert.ok(!/NEXT_PUBLIC_GEMINI/.test(read(file)), `${file} uses NEXT_PUBLIC_GEMINI`);
    }
  });

  it("only the server config reads GEMINI_* env vars, and it is server-only", () => {
    const readers = ["app", "lib"].flatMap(walk).filter((f) => /process\.env\[?.*GEMINI|GEMINI_API_KEY_ENV/.test(read(f)));
    assert.deepEqual(readers.map((f) => f.replace(/\\/g, "/")), ["lib/poker/gemini/config.ts"]);
    assert.match(read("lib/poker/gemini/config.ts"), /^import "server-only";$/m);
    assert.match(read("lib/poker/service.ts"), /^import "server-only";$/m);
  });

  it("the Gemini client sends the key as a header, not a query parameter", () => {
    const src = read("lib/poker/gemini/client.ts");
    assert.ok(src.includes('"x-goog-api-key"'));
    assert.ok(!/[?&]key=/.test(src));
  });
});
