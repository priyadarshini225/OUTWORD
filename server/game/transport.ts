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
  function restore(peer: Peer, code: string, id: string, match: Match) {
    const group = match.groupFor(id);
    peer.join(channel(code, group));
    peer.emit("game:state", match.view(group));
    peer.emit("game:words", match.own(id));
  }
  function advance(code: string, match: Match) {
    if (!match.advance()) return;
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
      if (!room.locked || matches.has(room.code)) return;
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
