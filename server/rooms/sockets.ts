import type { Server, Socket } from "socket.io";
import type { ClientEvents, ServerEvents } from "../../shared/contracts.js";
import { Registry } from "./registry.js";
import { LobbyError, parseCommand } from "./validation.js";
import type { sessions } from "./session.js";
import type { games } from "../game/transport.js";

export function attachRooms(
  io: Server<ClientEvents, ServerEvents>,
  identify: ReturnType<typeof sessions>["identify"],
  game: ReturnType<typeof games>,
) {
  const active = new Map<string, Socket<ClientEvents, ServerEvents>>();
  const channel = (code: string) => "lobby:" + code;
  const registry = new Registry({
    expired:game.expired,
    close: game.close,
    update: (lobby) => {
      io.to(channel(lobby.code)).emit("room:state", lobby);
      game.update(lobby);
    },
    enter: (session, code, id) => {
      const peer = active.get(session);
      peer?.join(channel(code));
      peer?.emit("room:identity", id);
      if (peer) game.enter(peer, code, id);
    },
    exit: (session, code, reason) => {
      const peer = active.get(session);
      peer?.leave(channel(code));
      if (peer) game.detach(peer);
      peer?.emit("room:exit", reason);
    },
  });
  const cleanup = setInterval(() => registry.sweep(Date.now()), 1000);
  cleanup.unref();
  io.httpServer.once("close", () => clearInterval(cleanup));
  io.on("connection", (socket) => {
    const session = identify(socket.request);
    if (!session) return;
    registry.sweep(Date.now());
    // Replace the connection first so the outgoing tab cannot mark its successor offline.
    const previous = active.get(session);
    active.set(session, socket);
    previous?.emit("room:exit", "Your session moved to another tab.");
    previous?.disconnect(true);
    registry.resume(session);
    let windowStart = Date.now(),
      count = 0;
    socket.on("room:command", (input, reply) => {
      if (typeof reply !== "function" || active.get(session) !== socket) return;
      try {
        const now = Date.now();
        if (now - windowStart >= 10000) {
          windowStart = now;
          count = 0;
        }
        if (++count > 30)
          throw new LobbyError("Too many requests. Wait a few seconds.");
        registry.execute(session, parseCommand(input));
        reply(null);
      } catch (error) {
        if (!(error instanceof LobbyError))
          console.error("Room command failed", error);
        reply(
          error instanceof LobbyError
            ? error.message
            : "Could not update this room.",
        );
      }
    });
    socket.on("disconnect", () => {
      if (active.get(session) !== socket) return;
      active.delete(session);
      registry.disconnect(session, Date.now());
    });
  });
  return registry;
}
