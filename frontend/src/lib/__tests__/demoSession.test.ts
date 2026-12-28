import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getDemo, POST as postDemo } from "@/app/api/demo/route";
import { POST as deposit } from "@/app/api/fund/deposit/route";
import { POST as registerKyc } from "@/app/api/kyc/register/route";
import { decodeDemoState, encodeDemoState } from "../demoSession";
import { runWithSimState, simCreateProposal, simDeposit, SIM_ACCOUNTS } from "../simulationStore";

const PERSONA = SIM_ACCOUNTS[4].address;

type Route = (request: NextRequest) => Promise<NextResponse>;

/** A browser: keeps the cookies it is given and sends them back. */
class Visitor {
  readonly cookies = new Map<string, string>();

  async call(route: Route, path: string, body?: unknown) {
    const response = await route(
      new NextRequest(`https://demo.test${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    );
    for (const cookie of response.cookies.getAll()) {
      if (cookie.value) this.cookies.set(cookie.name, cookie.value);
      else this.cookies.delete(cookie.name);
    }
    return response;
  }

  async deposited(): Promise<number> {
    const { snapshot } = await (await this.call(getDemo, "/api/demo")).json();
    return snapshot.deposited;
  }

  async verifyAndDeposit(amount: number) {
    expect((await this.call(registerKyc, "/api/kyc/register", { userAddress: PERSONA, devMode: true })).status).toBe(200);
    return this.call(deposit, "/api/fund/deposit", { address: PERSONA, accountIndex: 4, amount });
  }
}

beforeEach(() => vi.stubEnv("AZTEC_LIVE", "false"));
afterEach(() => vi.unstubAllEnvs());

describe("demo sessions", () => {
  it("keeps visitors apart and remembers each one", async () => {
    const a = new Visitor();
    const b = new Visitor();
    expect((await a.verifyAndDeposit(1_000)).status).toBe(200);
    expect(await a.deposited()).toBe(1_000);
    expect(await b.deposited()).toBe(0);

    await b.verifyAndDeposit(500);
    await b.call(postDemo, "/api/demo", { action: "reset" });
    expect(await b.deposited()).toBe(0);
    expect(await a.deposited()).toBe(1_000);
  });

  it("does not mix up visitors served at the same time", async () => {
    const visitors = Array.from({ length: 8 }, () => new Visitor());
    await Promise.all(visitors.map((v, i) => v.verifyAndDeposit(100 * (i + 1))));
    expect(await Promise.all(visitors.map((v) => v.deposited()))).toEqual(
      visitors.map((_, i) => 100 * (i + 1))
    );
  });

  it("saves on successful writes only", async () => {
    const v = new Visitor();
    await v.call(getDemo, "/api/demo");
    expect(v.cookies.size).toBe(0);
    // Not verified yet, so the deposit is refused.
    expect((await v.call(deposit, "/api/fund/deposit", { address: PERSONA, amount: 10 })).status).toBe(400);
    expect(v.cookies.size).toBe(0);
  });

  it("protects the cookie and keeps responses out of shared caches", async () => {
    const response = await new Visitor().call(postDemo, "/api/demo", { action: "reset" });
    expect(response.cookies.get("fs_demo")).toMatchObject({ httpOnly: true, sameSite: "lax", secure: true });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("starts a new demo when the cookie is unreadable", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const bad of ["v2.1.garbage", "v2.9.x", "v2.2.abc", "v1.1.old"]) {
      const v = new Visitor();
      v.cookies.set("fs_demo", bad);
      expect(await v.deposited()).toBe(0);
    }
    expect(warn).toHaveBeenCalledTimes(3); // an older format is expected, not a fault
    warn.mockRestore();
  });

  it("does not let a request reach the prototype visitors share", async () => {
    await new Visitor().call(deposit, "/api/fund/deposit", { address: "__proto__", amount: 5 });
    expect(({} as Record<string, unknown>).depositedAmount).toBeUndefined();
  });
});

describe("demo state encoding", () => {
  const fill = (count: number) =>
    runWithSimState(null, async () => {
      simDeposit(SIM_ACCOUNTS[0].address, 10);
      for (let i = 0; i < count; i++) {
        simCreateProposal(SIM_ACCOUNTS[0].address, `Home ${i}`, crypto.randomUUID().repeat(4), 1_000);
      }
    });

  it("fits a fresh demo in one cookie and splits a busy one", async () => {
    expect(encodeDemoState((await fill(0)).state)).toHaveLength(1);

    const { state } = await fill(60);
    const chunks = encodeDemoState(state)!;
    expect(chunks.length).toBeGreaterThan(1);
    const jar = new Map(chunks.map((c, i) => [i === 0 ? "fs_demo" : `fs_demo_${i}`, c]));
    expect(decodeDemoState((name) => jar.get(name))).toEqual(JSON.parse(JSON.stringify(state)));
  });

  it("refuses a state that no longer fits", async () => {
    expect(encodeDemoState((await fill(600)).state)).toBeNull();
  });
});

describe("API routes", () => {
  it("run inside a demo session whenever they use the simulation", () => {
    const api = fileURLToPath(new URL("../../app/api", import.meta.url));
    const unwrapped = readdirSync(api, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts"))
      .filter((f) => {
        const source = readFileSync(join(api, f), "utf8");
        const usesSim = /\bsim[A-Z]\w*\([^)]*/.test(source.replace(/\bsimResult\b/g, "")) &&
          source.includes("@/lib/simulationStore");
        return usesSim && /export (async )?function (GET|POST|PUT|PATCH|DELETE)\b/.test(source);
      });
    expect(unwrapped).toEqual([]);
  });
});
