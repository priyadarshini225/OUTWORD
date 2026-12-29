import { it, expect } from "vitest";
import { Match } from "../server/game/match";
import {
  defaults,
  rules,
  type Lobby,
  type GameView,
} from "../shared/contracts";
import { open, join, service, advance } from "./peers";

const round = 60000,
  results = rules.resultsSeconds * 1000,
  intro = rules.introSeconds * 1000;
function answer(view: GameView, index = 0) {
  if (view.phase !== "active") throw Error("Round inactive");
  const re = new RegExp("^" + view.pattern.replaceAll("_", ".") + "$");
  return [...service.dictionary.words].filter((word) => re.test(word))[index];
}
function fixture(size: number, rounds = 1) {
  let clock = 0;
  const room: Lobby = {
    code: "ABC234",
    locked: true,
    hostId: "0",
    settings: { ...defaults, capacity: 100, rounds, duration: 60 },
    members: Array.from({ length: size }, (_, i) => ({
      id: String(i),
      name: "P" + i,
      playing: true,
      connected: true,
    })),
  };
  const match = new Match(room, { ...service, now: () => clock });
  const step = (ms: number) => {
    clock += ms;
    match.advance();
    return match.view(0);
  };
  const score = (group: number, player = 0, index = 0) => {
    const view = match.view(group);
    const id = view.players[player].id;
    const word = answer(view, index);
    expect(match.submit(id, { roundId: view.roundId, word })).toEqual({ word });
    return id;
  };
  const offline = (ids: string[]) => {
    for (const member of room.members)
      if (ids.includes(member.id)) member.connected = false;
    match.presence(room);
  };
  return { match, step, score, offline, room };
}
it("runs 100 competitors through 20, 4 and 1 groups with new scores and harder patterns", () => {
  const { match, score, step } = fixture(100, 2);
  let expected = new Set(Array.from({ length: 100 }, (_, i) => String(i)));
  const used = new Set<string>();
  for (const [i, size] of [20, 4, 1].entries()) {
    const start = match.view(0);
    expect(start.phase).toBe("intro");
    expect(start.stage).toBe(i + 1);
    expect(start.overview[i].difficulty).toBe(["Easy", "Medium", "Hard"][i]);
    expect(match.size).toBe(size);
    const roster = start.overview[i].groups.flatMap((g) =>
      g.members.map((m) => m.id),
    );
    expect(new Set(roster)).toEqual(expected);
    expected = new Set();
    step(intro);
    for (let g = 0; g < size; g++) {
      const view = match.view(g);
      expect(view.players.every((p) => p.total === "0.00")).toBe(true);
      if (view.phase !== "active") throw Error();
      expect(used.has(view.pattern)).toBe(false);
      used.add(view.pattern);
      expected.add(score(g));
    }
    step(round + results);
    expect(match.view(0).round).toBe(2);
    const last = step(round);
    expect(last.phase).toBe("results");
    expect(
      last.overview[i].groups.every((g) => g.winner && expected.has(g.winner)),
    ).toBe(true);
    step(results);
  }
  const final = match.view(0);
  expect(final.phase).toBe("complete");
  expect(final.champion).toBe([...expected][0]);
  expect(final.statistics?.find((p) => p.id === final.champion)).toMatchObject({
    stage: 3,
    words: 3,
    exclusive: 3,
    best: "100.00",
  });
  expect(step(500000)).toEqual(final);
});
it("keeps finished groups waiting through a parallel tie-break, excluding nonleaders", () => {
  const { match, score, step } = fixture(11);
  step(intro);
  const winner = score(0);
  const a = score(1),
    b = score(1, 1);
  const outsider = match.view(1).players[2].id;
  const reveal = step(round);
  expect(reveal.overview[0].groups[0].winner).toBe(winner);
  expect(reveal.overview[0].groups[1].tied).toEqual([a, b]);
  const waiting = step(results);
  expect(waiting.waiting).toBe(true);
  const duel = match.view(1);
  expect(duel.sudden).toBe(true);
  expect(duel.deadline - duel.startedAt).toBe(30000);
  expect(duel.players.map((p) => p.id)).toEqual([a, b]);
  expect(match.view(2).sudden).toBe(true);
  expect(
    match.submit(outsider, { roundId: duel.roundId, word: answer(duel) }),
  ).toHaveProperty("error");
  expect(match.watch(a, 1)).toBeTruthy();
  expect(match.watch(outsider, 3)).toBeNull();
  score(1, 1);
  step(1);
  score(1, 0);
  step(29999);
  const outcome = match.view(1);
  if (outcome.phase !== "results") throw Error("Expected a tie-break reveal");
  expect(outcome.overview[0].groups[1].winner).toBe(b);
  expect(outcome.players.slice(0, 2).map((p) => [p.id, p.rank])).toEqual([
    [b, 1],
    [a, 2],
  ]);
  expect(outcome.players[0].total).toBe("50.00");
  expect(outcome.duel?.[0].points).toBe("50.00");
  const next = step(results);
  expect(next.stage).toBe(2);
  expect(next.players).toHaveLength(3);
  expect(next.players.map((p) => p.id)).toContain(b);
});
it("uses a stable fallback after a scoreless sudden death", () => {
  const { step } = fixture(4);
  const final = step(intro + round + results + 30000 + results);
  expect(final.phase).toBe("complete");
  expect(final.champion).toBeTruthy();
  expect(final.overview[0].groups[0].reason).toBe(
    "Preassigned tie-break order",
  );
  expect(final.players.map((p) => p.id)).toContain(final.champion);
  expect(step(20000).champion).toBe(final.champion);
});
it("selects by exclusive count when scores are equal without running a tie-break", () => {
  const { step, score } = fixture(4);
  step(intro);
  const winner = score(0);
  score(0, 1, 1);
  score(0, 2, 1);
  score(0, 1, 2);
  score(0, 3, 2);
  const view = step(round);
  expect(view.players[0].total).toBe(view.players[1].total);
  expect(view.overview[0].groups[0]).toMatchObject({
    winner,
    reason: "Exclusive words across the stage",
  });
  expect(step(results).champion).toBe(winner);
});
it("allows eliminated viewers to switch in a multi-group second stage", () => {
  const { match, score, step } = fixture(26);
  step(intro);
  const eliminated = match.view(0).players[1].id;
  for (let i = 0; i < 6; i++) score(i);
  const next = step(round + results + intro);
  expect(next.stage).toBe(2);
  expect(match.size).toBe(2);
  expect(match.watch(eliminated, 2)).toBeNull();
  expect(match.groupFor(eliminated)).toBe(1);
  const finalist = score(1);
  score(0);
  expect(match.own(eliminated).words).toEqual([]);
  expect(
    match.submit(eliminated, { roundId: next.roundId, word: answer(next) }),
  ).toHaveProperty("error");
  const last = step(round + results);
  expect(last.stage).toBe(3);
  expect(match.groupFor(eliminated)).toBe(0);
  expect(last.players.map((p) => p.id)).toContain(finalist);
});
it("continues after a host disconnect and expires a disconnected former leader over sockets", async () => {
  const a = await open(),
    b = await open();
  await a.send({
    type: "create",
    name: "A",
    settings: { ...defaults, rounds: 1, duration: 60 },
  });
  await b.send(join(a.room!.code));
  await a.send({ type: "start" });
  advance(intro);
  await expect.poll(() => a.game?.phase).toBe("active");
  await a.submit(answer(a.game!));
  a.socket.disconnect();
  await expect
    .poll(() => b.room?.members.find((m) => m.id === a.id)?.connected)
    .toBe(false);
  advance(round + results);
  await expect.poll(() => b.game?.champion).toBe(b.id);
  expect(b.game?.players.find((p) => p.id === a.id)?.total).toBe("100.00");
});
it("skips a group with no eligible players and crowns a sole remaining qualifier", () => {
  const { step, match, score, offline } = fixture(6);
  step(intro);
  offline(match.view(0).players.map((p) => p.id));
  const winner = score(1);
  const final = step(round + results);
  expect(final.overview[0].groups[0].empty).toBe(true);
  expect(final.champion).toBe(winner);
  expect(final.stage).toBe(1);
});
it("ends with no champion after everyone expires and preserves scores", () => {
  const { step, score, offline, room } = fixture(7);
  step(intro);
  score(0);
  offline(room.members.map((m) => m.id));
  const final = step(round + results);
  expect(final.phase).toBe("complete");
  expect(final.champion).toBeUndefined();
  expect(final.players[0].total).toBe("100.00");
  expect(final.overview[0].groups.every((g) => g.empty)).toBe(true);
});
it("honors a short disconnect and explicit withdrawal without erasing answers", () => {
  const { match, step, score, offline, room } = fixture(3);
  step(intro);
  const first = score(0);
  score(0, 0, 1);
  const second = score(0, 1, 2);
  step(45000);
  offline([second]);
  room.members = room.members.filter((p) => p.id !== first);
  match.presence(room);
  const final = step(30000);
  expect(final.players.find((p) => p.id === first)?.total).toBe("200.00");
  expect(final.players[0].id).toBe(second);
  expect(final.champion).toBe(second);
});

it("switches spectator subscriptions, restores selection and rejects eliminated players’ guesses", async () => {
  const host = await open();
  await host.send({
    type: "create",
    name: "Host",
    settings: { ...defaults, duration: 60, rounds: 1, playingHost: false },
  });
  const guests = await Promise.all(Array.from({ length: 6 }, () => open()));
  await Promise.all(
    guests.map((p, i) => p.send(join(host.room!.code, "P" + i))),
  );
  await host.send({ type: "start" });
  advance(intro);
  await expect
    .poll(() => guests.every((g) => g.game?.phase === "active"))
    .toBe(true);
  const watch = (p: typeof host, group: number) =>
    p.socket.timeout(2500).emitWithAck("game:watch", group);
  const [a, b] = [1, 2].map((n) => guests.find((g) => g.game!.group === n)!);
  expect(await watch(a, 2)).toBeTruthy();
  expect(await watch(host, 0)).toBeTruthy();
  expect(await watch(host, 2)).toBeNull();
  const spectator = await open(host.credential);
  expect(spectator.game?.group).toBe(2);
  await a.submit(answer(a.game!));
  await b.submit(answer(b.game!));
  await expect
    .poll(() =>
      spectator.events.filter((e) => JSON.stringify(e).includes("game:count")),
    )
    .toHaveLength(1);
  expect(spectator.mine).toEqual([]);
  expect(await spectator.submit(answer(b.game!))).toHaveProperty("error");
  advance(round + results + intro);
  const out = guests.find((g) => g !== a && g !== b)!;
  await expect.poll(() => out.game?.stage).toBe(2);
  expect(out.game?.players.map((p) => p.id).sort()).toEqual(
    [a.id, b.id].sort(),
  );
  expect(await out.submit(answer(out.game!))).toHaveProperty("error");
  expect(await watch(out, 1)).toBeNull();
  expect(await a.submit(answer(a.game!))).toHaveProperty("word");
  advance(round + results);
  await expect.poll(() => out.game?.champion).toBe(a.id);
  const final = await open(out.credential);
  expect(final.game?.champion).toBe(a.id);
  expect(final.game?.statistics).toHaveLength(6);
  advance(30*60*1000)
  service.registry.sweep(Date.now())
  await expect.poll(()=>final.exit).toMatch(/closed/)
  expect(final.room).toBeUndefined()
  expect(await final.submit('game')).toHaveProperty('error')
}, 15000);
