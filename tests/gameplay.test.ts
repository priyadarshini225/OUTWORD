import { it, expect } from "vitest";
import { advance, host, join, open, service } from "./peers";
import { rules, defaults, type GameView } from "../shared/contracts";
import { Match } from "../server/game/match";
type User = Awaited<ReturnType<typeof open>>;
async function phase(user: User, expected: GameView["phase"]) {
  await expect.poll(() => user.game?.phase, { timeout: 2500 }).toBe(expected);
  return user.game!;
}
async function active(user: User) {
  const view = await phase(user, "active");
  if (view.phase !== "active") throw Error();
  return view;
}
function examples(pattern: string) {
  const matches = new RegExp("^" + pattern.replaceAll("_", ".") + "$");
  return [...service.dictionary.words].filter((w) => matches.test(w));
}
// Test values rather than JSON keys. For example, NAME is also a valid answer.
function containsValue(input: unknown, word: string): boolean {
  if (typeof input === "string") return input.toLowerCase() === word;
  return (
    input !== null &&
    typeof input === "object" &&
    Object.values(input).some((value) => containsValue(value, word))
  );
}
it("closes on the deadline even when the scheduler is late and scores only once", async () => {
  const { leader, players } = await start();
  let now = 0;
  const match = new Match(leader.view(), { ...service, now: () => now });
  now = intro;
  match.advance();
  const first = match.view(0);
  if (first.phase !== "active") throw Error();
  const [word] = examples(first.pattern);
  const input = { roundId: first.roundId, word };
  expect(match.submit(players[0].id, input)).toEqual({ word });
  now = first.deadline;
  expect(match.submit(players[1].id, input)).toHaveProperty("error");
  now += 15001;
  expect(match.advance()).toBe(true);
  expect(match.advance()).toBe(false);
  const next = match.view(0);
  expect(next.round).toBe(2);
  expect(next.startedAt).toBe(first.deadline + 15000);
  expect(next.players.find((p) => p.id === players[0].id)?.total).toBe(
    "100.00",
  );
  expect(match.submit(players[0].id, null)).toHaveProperty("error");
  expect(
    match.submit(players[0].id, { roundId: next.roundId, word: 42 }),
  ).toHaveProperty("error");
});
it("keeps staggered matches isolated even with the same group number", async () => {
  const a = await start();
  advance(intro);
  const first = await active(a.leader);
  advance(7000);
  const b = await start();
  advance(intro);
  const second = await active(b.leader);
  expect(second.roundId).not.toBe(first.roundId);
  const [word] = examples(first.pattern);
  expect(await a.leader.submit(word)).toEqual({ word });
  expect(await b.leader.submit(word, first.roundId)).toHaveProperty("error");
  advance(duration - 7000 - intro);
  await phase(a.leader, "results");
  const resume = await open(b.leader.credential);
  expect(resume.game).toEqual(second);
  expect(resume.mine).toEqual([]);
  expect(
    b.players[1].events.some((e) => JSON.stringify(e).includes(first.roundId)),
  ).toBe(false);
});
async function start(headcount = 2, playing = true) {
  const leader = await host(playing, 10);
  const guests = await Promise.all(
    Array.from({ length: headcount - Number(playing) }, () => open()),
  );
  await Promise.all(
    guests.map((u, i) => u.send(join(leader.code, "User " + i))),
  );
  expect(await leader.send({ type: "start" })).toBeNull();
  const players = playing ? [leader, ...guests] : guests;
  await phase(leader, "intro");
  return { leader, players };
}
const intro = rules.introSeconds * 1000,
  duration = defaults.duration * 1000;
it("keeps answers private, streams counts, and restores only the owner’s accepted set", async () => {
  const {
    players: [a, b],
    leader,
  } = await start(2, false);
  expect(leader.game).not.toHaveProperty("pattern");
  expect(await leader.submit("test")).toHaveProperty("error");
  advance(intro);
  const view = await active(a);
  const [answer] = examples(view.pattern);
  await active(b);
  await active(leader);
  expect(await leader.submit(answer)).toHaveProperty("error");
  expect(await a.submit(answer.toUpperCase())).toEqual({ word: answer });
  expect(await a.submit(answer)).toEqual({ error: "Already submitted." });
  await expect
    .poll(() => b.events)
    .toContainEqual([
      "game:count",
      { id: a.id, count: 1, roundId: view.roundId },
    ]);
  const restored = await open(a.credential);
  expect(restored.mine).toEqual([answer]);
  expect(restored.game?.deadline).toBe(view.deadline);
  expect(await restored.submit(answer)).toHaveProperty("error");
  const other = await open(b.credential);
  expect(other.mine).toEqual([]);
  for (const user of [b, leader, other]) {
    const publicEvents = user.events.filter((e) =>
      JSON.stringify(e).startsWith('["game:'),
    );
    expect(containsValue(publicEvents, answer)).toBe(false);
    expect(JSON.stringify(publicEvents)).not.toMatch(/"answers"|"points"/);
  }
  advance(duration);
  const results = await phase(leader, "results");
  expect(JSON.stringify(results)).toContain('"' + answer + '"');
});
it("uses synchronized deadlines, concurrent shared scoring and exact 15-second transitions", async () => {
  const {
    players: [a, b, c],
  } = await start(3);
  expect(await a.submit("early")).toHaveProperty("error");
  advance(intro);
  const first = await active(a);
  expect((await active(b)).deadline).toBe(first.deadline);
  await active(c);
  const [one, two, three, four] = examples(first.pattern);
  for (const word of [one, two, three]) {
    const accepted = await Promise.all([a, b, c].map((u) => u.submit(word)));
    expect(accepted).toEqual(Array(3).fill({ word }));
  }
  advance(duration - 1);
  expect(await a.submit(four)).toEqual({ word: four });
  advance(1);
  expect(await b.submit(four)).toHaveProperty("error");
  const view = await phase(a, "results");
  if (view.phase !== "results") throw Error();
  expect(view.deadline - first.deadline).toBe(15000);
  expect(view.players[0]).toMatchObject({
    id: a.id,
    total: "200.00",
    points: "200.00",
    rank: 1,
  });
  expect(view.players[1]).toMatchObject({
    total: "100.00",
    points: "100.00",
    rank: 2,
  });
  expect(view.players[0].answers[0]).toEqual({
    word: one,
    shared: 3,
    points: "33.33",
  });
  expect(view.players[0].answers[3]).toEqual({
    word: four,
    shared: 1,
    points: "100.00",
  });
  advance(14999);
  const reconnect = await open(c.credential);
  expect(reconnect.game).toEqual(view);
  advance(1);
  const second = await active(a);
  expect(second.round).toBe(2);
  expect(second.pattern).not.toBe(first.pattern);
  expect(second.players.find((p) => p.id === a.id)).toMatchObject({
    count: 0,
    total: "200.00",
  });
  expect(
    await a.submit(examples(second.pattern)[0], first.roundId),
  ).toHaveProperty("error");
  advance(duration + 15000);
  await expect.poll(() => a.game?.round).toBe(3);
  advance(duration + 15000);
  const complete = await phase(a, "complete");
  expect(complete.players[0].total).toBe("200.00");
  advance(duration);
  expect((await open(a.credential)).game).toEqual(complete);
});
it("validates words, enforces a per-player rolling limit and ignores client score and time", async () => {
  const {
    players: [a, b],
  } = await start();
  advance(intro);
  const { pattern, roundId } = await active(a);
  const [answer] = examples(pattern);
  await active(b);
  const bad = pattern.replaceAll("_", "z");
  const wrong = answer.replace(/^./, "!");
  expect(await a.submit("a")).toHaveProperty("error");
  expect(await a.submit(wrong)).toHaveProperty("error");
  expect(await a.submit("x".repeat(40))).toHaveProperty("error");
  expect(
    await a.submit(service.dictionary.words.has(bad) ? "123" : bad),
  ).toHaveProperty("error");
  expect(await a.submit(answer)).toEqual({ word: answer });
  const restored = await open(a.credential);
  expect(await restored.submit(answer)).toEqual({
    error: "Slow down for a moment.",
  });
  const forged = {
    word: answer,
    roundId,
    score: 5000,
    id: a.id,
    deadline: Infinity,
  };
  expect(
    await b.socket.timeout(2000).emitWithAck("word:submit", forged),
  ).toEqual({ word: answer });
  advance(1000);
  expect(await restored.submit(answer)).toEqual({
    error: "Already submitted.",
  });
  advance(duration - 1000);
  const view = await phase(b, "results");
  expect(view.players.map((p) => p.total)).toEqual(["50.00", "50.00"]);
});
it("assigns balanced groups with independent patterns and isolated answer reveals", async () => {
  const { players } = await start(7);
  advance(intro);
  const views = await Promise.all(players.map(active));
  expect(new Set(views.map((v) => v.deadline)).size).toBe(1);
  expect(new Set(views.map((v) => v.pattern)).size).toBe(2);
  expect(views.map((v) => v.players.length).sort()).toEqual([
    3, 3, 3, 4, 4, 4, 4,
  ]);
  const a = players[0],
    b = players.find((p) => p.game?.group !== a.game?.group)!;
  const [answer] = examples(views[0].pattern);
  expect(await a.submit(answer)).toEqual({ word: answer });
  a.socket.disconnect();
  advance(duration);
  const result = await phase(b, "results");
  expect(result.players.every((p) => p.total === "0.00")).toBe(true);
  expect(b.events.some((e) => JSON.stringify(e).includes("game:count"))).toBe(
    false,
  );
  const resumed = await open(a.credential);
  expect(resumed.game?.players.find((p) => p.id === a.id)?.total).toBe(
    "100.00",
  );
});
it("preserves accepted words on departure and blocks former members", async () => {
  const {
    players: [a, b],
  } = await start();
  advance(intro);
  const { pattern, roundId } = await active(a);
  const [word] = examples(pattern);
  await a.submit(word);
  await a.send({ type: "leave" });
  expect(await a.submit(word, roundId)).toHaveProperty("error");
  advance(duration);
  expect((await phase(b, "results")).players[0]).toMatchObject({
    id: a.id,
    total: "100.00",
  });
});
