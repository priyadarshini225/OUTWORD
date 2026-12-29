import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { io } from "socket.io-client";

const port = process.env.PORT ?? "4182";
const url = "http://127.0.0.1:" + port;
const service = spawn(process.execPath, ["dist/server/index.js"], {
  env: { ...process.env, PORT: port },
  stdio: ["ignore", "pipe", "inherit"],
});
const client = io(url, {
  autoConnect: false,
  transports: ["websocket"],
  reconnection: false,
});
try {
  const signal = AbortSignal.timeout(15000);
  for await (const chunk of service.stdout) {
    if (chunk.toString().includes("listening on port")) break;
  }
  assert.equal(service.exitCode, null);
  const health = await fetch(url + "/health", { signal });
  assert.equal((await health.json()).status, "ok");
  assert.match(await (await fetch(url, { signal })).text(), /OUTWORD/);
  assert.equal(
    (await fetch(url + "/server/data/words.tsv", { signal })).status,
    404,
  );
  const session = await fetch(url + "/api/session", { signal });
  client.io.opts.extraHeaders = {
    Cookie: session.headers.get("set-cookie").split(";")[0],
  };
  const ready = once(client, "ready", { signal });
  client.on("connect", () => client.emit("sync"));
  client.connect();
  const [state] = await ready;
  assert.ok(Number.isFinite(state.serverTime));
  console.log(
    "Production HTML, health, private data and WebSocket checks passed",
  );
} finally {
  client.close();
  service.kill();
}
