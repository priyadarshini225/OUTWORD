import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  ClientEvents,
  ServerEvents,
  Lobby,
  Command,
  GameView,
  WordReply,
} from "../shared/contracts";

export function useRoom() {
  const [status, setStatus] = useState("Connecting");
  const [room, setRoom] = useState<Lobby>();
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [game, setGame] = useState<GameView>();
  const [mine, setMine] = useState<{ roundId: string; words: string[] }>();
  const [offset, setOffset] = useState(0);
  const peer = useRef<Socket<ServerEvents, ClientEvents> | null>(null);
  useEffect(() => {
    const socket: Socket<ServerEvents, ClientEvents> = io({
      autoConnect: false,
      reconnection: false,
    });
    peer.current = socket;
    let stopped = false,
      timer: number,
      delay = 500,
      restored = false,
      hadSeat = false;
    function retry() {
      if (stopped) return;
      setStatus("Reconnecting");
      clearTimeout(timer);
      timer = window.setTimeout(connect, delay);
      delay = Math.min(8000, delay * 2);
    }
    async function connect() {
      try {
        const response = await fetch("/api/session", {
          signal: AbortSignal.timeout(7000),
        });
        if (!response.ok) throw Error();
        if (!stopped) socket.connect();
      } catch {
        retry();
      }
    }
    let sentAt = 0;
    function sync() {
      if (!socket.connected) return;
      sentAt = Date.now();
      socket.emit("sync");
    }
    const clock = window.setInterval(sync, 15000);
    socket.on("connect", () => {
      delay = 500;
      sync();
    });
    socket.on("ready", ({ serverTime }) => {
      // Estimate server time at the midpoint of the sync round trip.
      setOffset(serverTime - (sentAt + Date.now()) / 2);
      setStatus("Online");
      if (hadSeat && !restored) {
        hadSeat = false;
        setId("");
        setRoom(undefined);
        setGame(undefined);
        setMine(undefined);
        setError("Your room session expired.");
      }
    });
    socket.on("disconnect", (reason) => {
      restored = false;
      setBusy(false);
      if (reason === "io server disconnect") setStatus("Inactive");
      else retry();
    });
    socket.on("connect_error", retry);
    socket.on("room:identity", (value) => {
      hadSeat = restored = true;
      setId(value);
      setError("");
      history.replaceState(null, "", "/");
    });
    socket.on("room:state", setRoom);
    socket.on("game:state", setGame);
    socket.on("game:words", setMine);
    socket.on("game:count", ({ id, roundId, count }) =>
      setGame((current) => {
        if (current?.phase !== "active" || current.roundId !== roundId)
          return current;
        return {
          ...current,
          players: current.players.map((p) =>
            p.id === id ? { ...p, count } : p,
          ),
        };
      }),
    );
    socket.on("room:exit", (reason) => {
      hadSeat = restored = false;
      setId("");
      setRoom(undefined);
      setGame(undefined);
      setMine(undefined);
      setError(reason);
      history.replaceState(null, "", "/");
    });
    connect();
    return () => {
      stopped = true;
      clearInterval(clock);
      clearTimeout(timer);
      socket.disconnect();
    };
  }, []);
  function send(command: Command) {
    const socket = peer.current;
    if (!socket?.connected || busy || status !== "Online") return;
    setBusy(true);
    setError("");
    socket.timeout(5000).emit("room:command", command, (timeout, message) => {
      setBusy(false);
      if (timeout) {
        setError("Connection interrupted. Restoring your room…");
        socket.disconnect();
      } else if (message) setError(message);
    });
  }
  async function submit(word: string): Promise<WordReply> {
    const socket = peer.current;
    if (!socket?.connected || game?.phase !== "active")
      return { error: "Not connected to a round." };
    try {
      return await socket
        .timeout(4000)
        .emitWithAck("word:submit", { roundId: game.roundId, word });
    } catch {
      return { error: "No confirmation. Check your accepted words." };
    }
  }
  async function watch(group: number) {
    const socket = peer.current;
    if (!socket?.connected) return;
    try {
      const message = await socket
        .timeout(4000)
        .emitWithAck("game:watch", group);
      if (message) setError(message);
    } catch {
      setError("Could not switch groups. Please try again.");
    }
  }
  return {
    watch,
    game,
    submit,
    offset,
    words: mine && mine.roundId === game?.roundId ? mine.words : [],
    room,
    id,
    status,
    error,
    setError,
    disabled: status !== "Online" || busy,
    send,
  };
}
export type Controls = Pick<ReturnType<typeof useRoom>, "send" | "disabled">;
