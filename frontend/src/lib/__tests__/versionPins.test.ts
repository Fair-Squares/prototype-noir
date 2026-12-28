import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");

// The frontend Docker image holds only frontend/, without the files checked here.
describe.skipIf(!existsSync(join(root, ".aztec-version")))("Aztec version pins", () => {
  // Contracts, node image and SDK must move together: a mismatch compiles but
  // then fails at run time with misleading errors.
  const version = existsSync(join(root, ".aztec-version")) ? read(".aztec-version").trim() : "";

  it.each(["frontend/package.json", "scripts/package.json"])("%s", (path) => {
    const deps = Object.entries(JSON.parse(read(path)).dependencies as Record<string, string>);
    const pins = deps.filter(([name]) => name.startsWith("@aztec-labs/"));
    expect(pins.length).toBeGreaterThan(0);
    expect(pins.filter(([, v]) => v !== version)).toEqual([]);
  });

  it("contracts", () => {
    const manifests = readdirSync(join(root, "contracts"), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("Nargo.toml") && !f.includes("target"));
    const stale = manifests.flatMap((f) =>
      [...read(join("contracts", f)).matchAll(/aztec-labs-eng\/aztec-nr", tag = "([^"]+)"/g)]
        .filter(([, tag]) => tag !== `v${version}`)
        .map(([, tag]) => `${f}: ${tag}`)
    );
    expect(stale).toEqual([]);
  });

  it("docker image, aztec-up file and vendored fee contract", () => {
    expect(read("docker-compose.yml")).toContain(`&aztec-image azteclabs/aztec:${version}\n`);
    expect(read(".aztecrc").trim()).toContain(version);
    expect(JSON.parse(read("frontend/src/lib/sponsoredFpcArtifact.json")).aztec_version).toBe(version);
  });
});
