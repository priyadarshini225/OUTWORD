import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import type { ClientEvents, ServerEvents } from "../shared/contracts.js";
import { loadWords } from "./dictionary/index.js";
import { buildPool } from "./dictionary/patterns.js";
import { sessions, allowedOrigin } from "./rooms/session.js";
import { attachRooms } from "./rooms/sockets.js";

import { games } from "./game/transport.js";
export function createApp(now: () => number = Date.now) {
  const dictionary = loadWords();
  const pools = {
    Easy: buildPool(dictionary, "Easy"),
    Medium: buildPool(dictionary, "Medium"),
    Hard: buildPool(dictionary, "Hard"),
  };
  for (const [level, pool] of Object.entries(pools)) {
    if (pool.length < 20) throw Error("Too few patterns for " + level);
    console.log(level, pool.length, "patterns");
  }
  const app = express();
  app.disable("x-powered-by");
  const server = createServer(app);
  const session = sessions();
  app.get("/api/session", session.bootstrap);
  const io = new Server<ClientEvents, ServerEvents>(server, {
    maxHttpBufferSize: 4096,
    allowRequest: (req, done) => done(null, allowedOrigin(req)),
  });
  io.use((socket, next) =>
    next(
      session.identify(socket.request)
        ? undefined
        : new Error("Session required"),
    ),
  );
  const game = games(io, { dictionary, pools, now });
  const registry = attachRooms(io, session.identify, game);
  io.on("connection", (socket) => {
    socket.on("sync", (...args) => {
      if (!args.length) socket.emit("ready", { serverTime: now() });
    });
  });
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  return { app, server, dictionary, pools, io, registry, game };
}
export function listen(server: ReturnType<typeof createServer>) {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Invalid PORT");
  server.listen(port, () => console.log("OUTWORD listening on port", port));
}
