import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { once } from "node:events";
import { io, type Socket } from "socket.io-client";
import { createApp } from "../server/app";
import {
  defaults,
  type Command,
  type ClientEvents,
  type ServerEvents,
  type Lobby,
} from "../shared/contracts";
import { parseCommand } from "../server/rooms/validation";

type Peer = Socket<ServerEvents, ClientEvents>;
let service: ReturnType<typeof createApp>, url: string;
const peers: Peer[] = [];
beforeAll(async () => {
  service = createApp();
  service.server.listen(0, "127.0.0.1");
  await once(service.server, "listening");
  const address = service.server.address();
  if (!address || typeof address === "string") throw Error();
  url = "http://127.0.0.1:" + address.port;
}, 15000);
afterEach(async () => {
  peers.splice(0).forEach((s) => s.disconnect());
  await expect.poll(() => service.io.sockets.sockets.size).toBe(0);
  service.registry.sweep(Date.now() + 61000);
});
afterAll(async () => {
  await service.io.close();
});
async function cookie() {
  const response = await fetch(url + "/api/session");
  const value = response.headers.get("set-cookie")!;
  expect(value).toMatch(/HttpOnly; SameSite=Strict/);
  return value.split(";")[0];
}
function client(token: string, origin = url) {
  const socket: Peer = io(url, {
    autoConnect: false,
    extraHeaders: { Cookie: token, Origin: origin },
    forceNew: true,
    reconnection: false,
    transports: ["websocket"],
  });
  peers.push(socket);
  return socket;
}
async function open(token?: string) {
  const credential = token ?? (await cookie());
  const socket = client(credential);
  const state = {
    room: undefined as Lobby | undefined,
    id: "",
    exit: "",
    credential,
    socket,
    send: (input: Command) =>
      socket.timeout(2500).emitWithAck("room:command", input),
  };
  socket.on("room:identity", (id) => (state.id = id));
  socket.on("room:state", (view) => (state.room = view));
  socket.on("room:exit", (reason) => {
    state.room = undefined;
    state.exit = reason;
  });
  socket.on("connect", () => socket.emit("sync"));
  const ready = new Promise<void>((resolve, reject) => {
    socket.once("ready", () => resolve());
    socket.once("connect_error", reject);
  });
  socket.connect();
  await ready;
  return state;
}
async function host(playingHost = true, capacity = 5) {
  const user = await open();
  expect(
    await user.send({
      type: "create",
      name: " Alex ",
      settings: { ...defaults, playingHost, capacity },
    }),
  ).toBeNull();
  return { ...user, view: () => user.room!, code: user.room!.code };
}
const join = (code: string, name = "Bob"): Command => ({
  type: "join",
  code,
  name,
});
it("rejects forged credentials and cross-origin handshakes", async () => {
  const token = await cookie();
  for (const socket of [
    client(""),
    client(token + "a"),
    client(token, "https://outside.invalid"),
  ]) {
    const denied = new Promise<void>((resolve) =>
      socket.once("connect_error", () => resolve()),
    );
    socket.connect();
    await denied;
    expect(socket.connected).toBe(false);
  }
});
it("checks names, settings and malformed payloads at runtime", async () => {
  const guest = await open();
  const create = { type: "create", name: "Jo", settings: defaults } as const;
  for (const input of [
    undefined,
    null,
    [],
    {},
    "start",
    { type: "start-now" },
    join("ABC234", "<b>"),
    join("ABC234", "  "),
    join("ABC234", "a".repeat(25)),
    join("OOOOOO"),
  ])
    expect(() => parseCommand(input)).toThrow();
  for (const change of [
    { duration: 121 },
    { capacity: 1 },
    { capacity: 101 },
    { rounds: 0 },
    { rounds: 6 },
    { rounds: 1.5 },
    { difficulty: "constructor" },
    { playingHost: "true" },
  ]) {
    expect(
      await guest.send({
        ...create,
        settings: { ...defaults, ...change },
      } as Command),
    ).toMatch(/settings/);
  }
  expect(await guest.send(join("ABC234"))).toMatch(/not found/);
  expect(await guest.send(create)).toBeNull();
  expect(await guest.send(create)).toMatch(/Leave/);
});
it("counts the host, normalizes names, isolates rooms and admits only one last-seat request", async () => {
  const a = await host(true, 2),
    other = await host(),
    b = await open(),
    c = await open();
  expect(a.code).not.toBe(other.code);
  expect(a.view().members[0].name).toBe("Alex");
  expect(await b.send(join(a.code, "aLeX"))).toMatch(/taken/);
  const results = await Promise.all([
    b.send(join(a.code.toLowerCase())),
    c.send(join(a.code, "Li")),
  ]);
  expect(results).toContain(null);
  expect(results).toContain("This room is full.");
  await expect.poll(() => a.view().members.length).toBe(2);
  expect(other.view().members).toHaveLength(1);
  expect(JSON.stringify(a.view())).not.toContain("session");
  expect(JSON.stringify(a.view())).not.toContain(a.credential.split("=")[1]);
});
it("spectators do not occupy seats and only the host can remove or start", async () => {
  const a = await host(false, 2),
    b = await open(),
    c = await open();
  expect(await b.send(join(a.code))).toBeNull();
  expect(await a.send({ type: "start" })).toMatch(/two/);
  expect(await c.send(join(a.code, "Jo"))).toBeNull();
  expect(await b.send({ type: "start" })).toMatch(/host/);
  expect(await b.send({ type: "kick", id: c.id })).toMatch(/host/);
  expect(await a.send({ type: "kick", id: a.id })).toMatch(/another/);
  expect(await a.send({ type: "kick", id: c.id })).toBeNull();
  await expect.poll(() => c.exit).toMatch(/removed/);
  expect(await c.send(join(a.code, "New"))).toMatch(/removed/);
  expect(a.view().members).toHaveLength(2);
});
it("locks below capacity, refuses new players, repeat starts and removals, restores known sessions", async () => {
  const a = await host(),
    b = await open(),
    c = await open();
  await b.send(join(a.code));
  expect(await a.send({ type: "start" })).toBeNull();
  expect(a.view().locked).toBe(true);
  expect(await a.send({ type: "start" })).toMatch(/locked/);
  expect(await a.send({ type: "kick", id: b.id })).toMatch(/locked/);
  expect(await c.send(join(a.code))).toMatch(/started/);
  b.socket.disconnect();
  const resumed = await open(b.credential);
  expect(resumed.id).toBe(b.id);
  expect(resumed.room?.locked).toBe(true);
});
it("restores host privileges on refresh and closes the old connection", async () => {
  const a = await host();
  const replacement = await open(a.credential);
  await expect.poll(() => a.socket.connected).toBe(false);
  expect(replacement.id).toBe(a.id);
  expect(replacement.room?.hostId).toBe(a.id);
  expect(replacement.room?.members).toHaveLength(1);
  expect(replacement.room?.members[0].connected).toBe(true);
});
it("reserves seats during grace, promotes the next player after expiry and cleans empty rooms", async () => {
  const a = await host(true, 2),
    b = await open(),
    c = await open();
  await b.send(join(a.code));
  a.socket.disconnect();
  await expect.poll(() => b.room?.members[0].connected).toBe(false);
  expect(await c.send(join(a.code))).toMatch(/full/);
  service.registry.sweep(Date.now() + 61000);
  await expect.poll(() => b.room?.hostId).toBe(b.id);
  expect(await c.send(join(a.code, "Chris"))).toBeNull();
  await b.send({ type: "leave" });
  expect(b.room).toBeUndefined();
  b.socket.disconnect();
  await expect.poll(() => c.room?.hostId).toBe(c.id);
  c.socket.disconnect();
  await expect.poll(() => service.io.sockets.sockets.size).toBe(0);
  service.registry.sweep(Date.now() + 61000);
  const fresh = await open(a.credential);
  expect(fresh.room).toBeUndefined();
  expect(await fresh.send(join(a.code))).toMatch(/not found/);
});
it("requires two active competitors and excludes offline seats from the locked roster", async () => {
  const a = await host(),
    b = await open(),
    c = await open();
  await b.send(join(a.code));
  b.socket.disconnect();
  await expect.poll(() => a.view().members[1].connected).toBe(false);
  expect(await a.send({ type: "start" })).toMatch(/two/);
  await c.send(join(a.code, "Taylor"));
  expect(await a.send({ type: "start" })).toBeNull();
  expect(a.view().members.map((m) => m.id)).toEqual([a.id, c.id]);
});
