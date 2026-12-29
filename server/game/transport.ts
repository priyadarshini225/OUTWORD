import type { Server, Socket } from "socket.io";
import type {
  ClientEvents,
  ServerEvents,
  Lobby,
} from "../../shared/contracts.js";
import { Match, type Resources } from "./match.js";

type Peer = Socket<ClientEvents, ServerEvents>;
const channel = (code: string, group: number) => "match:" + code + ":" + group;

export function games(
  io: Server<ClientEvents, ServerEvents>,
  resources: Resources,
) {
  const matches = new Map<string, Match>();
  // Bind a socket to an identity only via the authenticated room registry.
  const seats = new Map<Peer, { code: string; id: string }>();
  function subscribe(peer: Peer, code: string, group: number) {
    const target = channel(code, group);
    for (const room of peer.rooms)
      if (room.startsWith("match:") && room !== target) peer.leave(room);
    peer.join(target);
  }
  function restore(peer: Peer, code: string, id: string, match: Match) {
    const group = match.groupFor(id);
    subscribe(peer, code, group);
    peer.emit("game:state", match.view(group));
    peer.emit("game:words", match.own(id));
  }
  function advance(code: string, match: Match) {
    if (!match.advance()) return;
    // Rebind everyone before broadcasting, including players eliminated by this transition.
    for (const [peer, seat] of seats)
      if (seat.code === code) subscribe(peer, code, match.groupFor(seat.id));
    for (let group = 0; group < match.size; group++) {
      io.to(channel(code, group)).emit("game:state", match.view(group));
    }
  }
  function tick() {
    for (const [code, match] of matches) advance(code, match);
  }
  const ticker = setInterval(tick, 100);
  ticker.unref();
  io.httpServer.once("close", () => clearInterval(ticker));
  function detach(peer: Peer) {
    const seat = seats.get(peer);
    if (!seat) return;
    seats.delete(peer);
    const match = matches.get(seat.code);
    if (match) peer.leave(channel(seat.code, match.groupFor(seat.id)));
  }
  io.on("connection", (peer) => {
    peer.on("disconnect", () => detach(peer));
    let switches: number[] = [];
    peer.on("game:watch", (group, reply) => {
      if (typeof reply !== "function") return;
      const now = resources.now();
      switches = switches.filter((t) => now - t < 1000);
      if (switches.length >= 5)
        return reply("Slow down before switching groups.");
      switches.push(now);
      const seat = seats.get(peer);
      const match = seat && matches.get(seat.code);
      if (!seat || !match) return reply("No active game.");
      advance(seat.code, match);
      const error = match.watch(seat.id, group);
      if (!error) restore(peer, seat.code, seat.id, match);
      reply(error);
    });
    peer.on("word:submit", (input, reply) => {
      if (typeof reply !== "function") return;
      const seat = seats.get(peer);
      const match = seat && matches.get(seat.code);
      if (!seat || !match) return reply({ error: "No active game." });
      const { code, id } = seat;
      const result = match.submit(id, input);
      if ("word" in result) {
        const own = match.own(id);
        peer.emit("game:words", own);
        io.to(channel(code, match.groupFor(id))).emit("game:count", {
          id,
          roundId: own.roundId,
          count: own.words.length,
        });
      }
      reply(result);
    });
  });
  return {
    tick,
    expired:(code:string)=>matches.get(code)?.expired??false,
    detach,
    enter(peer: Peer, code: string, id: string) {
      seats.set(peer, { code, id });
      const match = matches.get(code);
      if (match) {
        advance(code, match);
        restore(peer, code, id, match);
      }
    },
    update(room: Lobby) {
      if (!room.locked) return;
      const current = matches.get(room.code);
      if (current) {
        advance(room.code, current);
        current.presence(room);
        return;
      }
      const match = new Match(room, resources);
      matches.set(room.code, match);
      for (const [peer, seat] of seats)
        if (seat.code === room.code) restore(peer, seat.code, seat.id, match);
    },
    close(code: string) {
      matches.delete(code);
    },
  };
}
