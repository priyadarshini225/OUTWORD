import { fork } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import { io } from "socket.io-client";

// Exercise only a new, isolated production process on this computer.
const port = Number(process.env.LOAD_PORT || 4196);
const url = "http://127.0.0.1:" + port;
const service = fork("dist/server/index.js", [], {
  execArgv: ["--import", "./scripts/metrics.mjs"],
  env: { ...process.env, PORT: String(port), COOKIE_SECURE: "false" },
  silent: true,
});
service.stderr.pipe(process.stderr);
const people = Array.from({ length: 100 }, (_, i) => ({
  name: "Player " + (i + 1),
  words: [],
  updates: 0,
}));
const latencies = [];
let accepted = 0;
let rss = 0,
  loop = 0,
  drops = 0,
  resultsAt = 0;
service.on("message", (m) => {
  rss = Math.max(rss, m.rss);
  loop = m.loop;
});
const dictionary = readFileSync("dist/server/data/words.tsv", "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split("\t")[0]);
async function waitFor(condition, limit = 10000) {
  const end = Date.now() + limit;
  while (!condition()) {
    assert(Date.now() < end, "Timed out waiting for " + condition);
    await sleep(20);
  }
}
async function connect(p) {
  p.cookie ??= (await fetch(url + "/api/session")).headers
    .get("set-cookie")
    .split(";")[0];
  const socket = io(url, {
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
    autoConnect: false,
    extraHeaders: { Cookie: p.cookie, Origin: url },
  });
  p.socket = socket;
  socket.on("room:identity", (id) => (p.id = id));
  socket.on("room:state", (state) => (p.room = state));
  socket.on("game:state", (game) => {
    p.game = game;
    if (game.phase === "results") resultsAt = Date.now();
  });
  socket.on("game:words", (data) => (p.words = data.words));
  socket.on("game:count", () => p.updates++);
  socket.on("disconnect", (reason) => {
    if (reason !== "io client disconnect") drops++;
  });
  socket.on("connect", () => socket.emit("sync"));
  await new Promise((resolve, reject) => {
    socket.once("ready", resolve);
    socket.once("connect_error", reject);
    socket.connect();
  });
}
async function command(p, data) {
  assert.equal(
    await p.socket.timeout(8000).emitWithAck("room:command", data),
    null,
  );
}
async function submit(p, word, valid = true) {
  const start = performance.now();
  const ack = await p.socket
    .timeout(5000)
    .emitWithAck("word:submit", { roundId: p.game.roundId, word });
  latencies.push(performance.now() - start);
  if (valid) {
    assert.equal(ack.word, word);
    accepted++;
  } else assert.ok(ack.error);
}
try {
  let ready = false;
  service.stdout.on("data", (data) => {
    if (data.toString().includes("listening on port")) ready = true;
  });
  await waitFor(() => ready, 20000);
  const first = people[0];
  await connect(first);
  await command(first, {
    type: "create",
    name: first.name,
    settings: {
      capacity: 100,
      duration: 60,
      rounds: 1,
      difficulty: "Easy",
      playingHost: true,
    },
  });
  await Promise.all(
    people.slice(1).map(async (p, i) => {
      await sleep(i * 20);
      await connect(p);
      await command(p, { type: "join", code: first.room.code, name: p.name });
    }),
  );
  await waitFor(() => people.every((p) => p.room?.members.length === 100));
  await command(first, { type: "start" });
  await waitFor(() => people.every((p) => p.game?.phase === "active"));
  const deadline = first.game.deadline;
  assert.equal(new Set(people.map((p) => p.game.pattern)).size, 20);
  assert.equal(new Set(people.map((p) => p.id)).size, 100);
  for (const p of people) {
    assert.equal(p.game.players.length, 5);
    assert.equal(p.game.deadline, deadline);
    const expression = new RegExp(
      "^" + p.game.pattern.replaceAll("_", ".") + "$",
    );
    p.answers = dictionary.filter((word) => expression.test(word));
    p.leader = p.game.players[0].id === p.id;
  }
  console.log("100 active players in 20 groups");
  // Ten synchronized bursts plus invalid, duplicate and exclusive answers.
  for (let i = 0; i < 10; i++) {
    await sleep(Math.max(0, deadline - 59000 + i * 5800 - Date.now()));
    await Promise.all(people.map((p) => submit(p, p.answers[i])));
    if (i === 1)
      await Promise.all(people.map((p) => submit(p, p.answers[0], false)));
    if (i === 2) await Promise.all(people.map((p) => submit(p, "123", false)));
    if (i === 4)
      await Promise.all(
        people
          .filter((_, n) => n % 10 === 0)
          .map(async (p) => {
            const { id, words } = p;
            p.socket.disconnect();
            p.words = [];
            await connect(p);
            assert.equal(p.id, id);
            assert.deepEqual(p.words, words);
            assert.equal(p.game.deadline, deadline);
          }),
      );
  }
  await Promise.all(
    people.filter((p) => p.leader).map((p) => submit(p, p.answers[10])),
  );
  await waitFor(() => people.every((p) => p.game.phase === "results"), 14000);
  assert.equal(accepted, 1020);
  assert.equal(latencies.length, 1220);
  assert(resultsAt >= deadline);
  assert(people.every((p) => p.updates === 51));
  for (const p of people) {
    const row = p.game.players.find((m) => m.id === p.id);
    assert.equal(row.total, p.leader ? "300.00" : "200.00");
    assert.deepEqual(
      row.answers.map((a) => a.word),
      p.words,
    );
    assert.equal(
      p.game.overview[0].groups[p.game.group - 1].winner,
      p.game.players[0].id,
    );
  }
  await waitFor(() => people.every((p) => p.game.stage === 2), 19000);
  assert.deepEqual(
    new Set(
      first.game.overview[1].groups.flatMap((g) => g.members.map((p) => p.id)),
    ),
    new Set(people.filter((p) => p.leader).map((p) => p.id)),
  );
  assert.equal(drops, 0);
  latencies.sort((a, b) => a - b);
  const quantile = (q) =>
    Number(latencies[Math.ceil(latencies.length * q) - 1].toFixed(2));
  console.log(
    JSON.stringify({
      clients: 100,
      reconnects: 10,
      unexpectedDisconnects: drops,
      acks: latencies.length,
      accepted,
      rejected: latencies.length - accepted,
      p50ms: quantile(0.5),
      p95ms: quantile(0.95),
      p99ms: quantile(0.99),
      maxMs: quantile(1),
      lastRevealDelayMs: resultsAt - deadline,
      peakSampledRssMiB: Math.round(rss / 1048576),
      loopP99ms: Number(loop.toFixed(2)),
      stageTwoGroups: first.game.overview[1].groups.length,
    }),
  );
} finally {
  for (const p of people) p.socket?.disconnect();
  service.kill();
}
