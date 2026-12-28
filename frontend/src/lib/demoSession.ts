/**
 * demoSession.ts: gives every visitor of the simulated demo their own fund.
 *
 * The simulation used to be one module-level object, so all visitors of the
 * public demo shared it, and a new server instance started from the seed again.
 * Here the visitor's state travels with them in a cookie instead: a request
 * loads it, the handler runs against it, and a successful write sends it back.
 * No server storage is needed, and any instance can serve any request.
 *
 * It is demo data with no value, so the cookie is not signed: tampering with it
 * only changes what that one visitor sees. Live mode bypasses all of this.
 */
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { NextResponse, type NextRequest } from "next/server";
import { isLiveModeEnabled } from "./aztecLive";
import { isSimState, runWithSimState, type SimState } from "./simulationStore";

const COOKIE = "fs_demo";
/** Bump when the shape of SimState changes, so older cookies start afresh. */
const FORMAT = "v2";
const MAX_AGE_SECONDS = 24 * 60 * 60;
/** Browsers cap one cookie at about 4 KB including its name and attributes. */
const CHUNK_CHARS = 3_600;
/** Three chunks stay well inside the usual 16 KB limit on request headers.
 *  A finished tour needs one. */
const MAX_CHUNKS = 3;
const MAX_STATE_BYTES = 256 * 1024;

const chunkName = (i: number) => (i === 0 ? COOKIE : `${COOKIE}_${i}`);

/** Cookie values for a state, or null when it no longer fits. */
export function encodeDemoState(state: SimState): string[] | null {
  const packed = deflateRawSync(JSON.stringify(state), { level: 9 }).toString("base64url");
  const count = Math.ceil(packed.length / CHUNK_CHARS);
  if (count > MAX_CHUNKS) return null;
  return Array.from({ length: count }, (_, i) => {
    const part = packed.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS);
    return i === 0 ? `${FORMAT}.${count}.${part}` : part;
  });
}

/** The state held in the cookies, or null for a new visitor. Throws when the
 *  cookies are present but unreadable. */
export function decodeDemoState(read: (name: string) => string | undefined): SimState | null {
  const first = read(COOKIE);
  if (!first) return null;
  const [format, countText, ...head] = first.split(".");
  if (format !== FORMAT) return null;

  const count = Number(countText);
  if (!Number.isInteger(count) || count < 1 || count > MAX_CHUNKS) {
    throw new Error("bad chunk count");
  }
  let packed = head.join(".");
  for (let i = 1; i < count; i++) {
    const part = read(chunkName(i));
    if (!part) throw new Error(`chunk ${i} of ${count} is missing`);
    packed += part;
  }
  const json = inflateRawSync(Buffer.from(packed, "base64url"), {
    maxOutputLength: MAX_STATE_BYTES,
  }).toString("utf8");
  const state: unknown = JSON.parse(json);
  if (!isSimState(state)) throw new Error("not a demo state");
  return state;
}

function loadState(request: NextRequest): SimState | null {
  try {
    return decodeDemoState((name) => request.cookies.get(name)?.value);
  } catch (err) {
    // Client-supplied and worthless, so an unreadable cookie means a new demo
    // rather than an error the visitor could only fix by clearing cookies.
    console.warn("[demoSession] starting a new demo:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** Wrap an API route handler that reads or writes the simulation. */
export function withDemoSession(
  handler: (request: NextRequest) => Promise<NextResponse>
): (request: NextRequest) => Promise<NextResponse> {
  return async (request) => {
    if (isLiveModeEnabled()) return handler(request);

    const { result: response, state } = await runWithSimState(loadState(request), () =>
      handler(request)
    );
    response.headers.set("Cache-Control", "private, no-store");

    // Reads never save: a page fires several at once and none may overwrite a
    // concurrent write. A refused action leaves the saved demo as it was.
    if (request.method === "GET" || request.method === "HEAD" || !response.ok) return response;

    const chunks = encodeDemoState(state);
    if (!chunks) {
      return NextResponse.json(
        { error: "This demo is full, so that change was not saved. Start over to continue." },
        { status: 409 }
      );
    }
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const name = chunkName(i);
      if (i < chunks.length) {
        response.cookies.set(name, chunks[i], {
          httpOnly: true,
          sameSite: "lax",
          secure: request.nextUrl.protocol === "https:",
          path: "/",
          maxAge: MAX_AGE_SECONDS,
        });
      } else if (request.cookies.has(name)) {
        response.cookies.delete(name);
      }
    }
    return response;
  };
}
