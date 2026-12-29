import { afterAll, afterEach, beforeAll, expect } from "vitest";
import { once } from "node:events";
import { io, type Socket } from "socket.io-client";
import { createApp } from "../server/app";
import {
  defaults,
  type Command,
  type ClientEvents,
  type ServerEvents,
  type Lobby,
  type GameView,
} from "../shared/contracts";

type Peer = Socket<ServerEvents, ClientEvents>;
export let service: ReturnType<typeof createApp>, url: string;
const peers: Peer[] = [];
beforeAll(async () => {
  service = createApp(() => clock);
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
export async function cookie() {
  const response = await fetch(url + "/api/session");
  const value = response.headers.get("set-cookie")!;
  expect(value).toMatch(/HttpOnly; SameSite=Strict/);
  return value.split(";")[0];
}
export function client(token: string, origin = url) {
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
export async function open(token?: string) {
  const credential = token ?? (await cookie());
  const socket = client(credential);
  const state = {
    room: undefined as Lobby | undefined,
    id: "",
    exit: "",
    game: undefined as GameView | undefined,
    mine: [] as string[],
    events: [] as unknown[],
    submit: (
      word: string,
      roundId?: string,
    ): Promise<import("../shared/contracts").WordReply> =>
      socket
        .timeout(2500)
        .emitWithAck("word:submit", {
          word,
          roundId: roundId ?? state.game!.roundId,
        }),
    credential,
    socket,
    send: (input: Command) =>
      socket.timeout(2500).emitWithAck("room:command", input),
  };
  socket.onAny((event, ...args) => state.events.push([event, ...args]));
  socket.on("game:state", (game) => {
    state.game = game;
  });
  socket.on("game:words", (own) => {
    state.mine = own.words;
  });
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
export async function host(playingHost = true, capacity = 5) {
  const user = await open();
  expect(
    await user.send({
      type: "create",
      name: " Alex ",
      settings: { ...defaults, playingHost, capacity },
    }),
  ).toBeNull();
  return Object.assign(user, { view: () => user.room!, code: user.room!.code });
}
export const join = (code: string, name = "Bob"): Command => ({
  type: "join",
  code,
  name,
});

let clock = 1000000;
export function advance(ms: number) {
  clock += ms;
  service.game.tick();
}
