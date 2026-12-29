import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { CircleHelp, Plus, LogIn, Users, ShieldCheck } from "lucide-react";
import { io, type Socket } from "socket.io-client";
import type { ClientEvents, ServerEvents } from "../shared/contracts";
import { Guide } from "./Guide";
import { Button } from "./ui";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "./style.css";

function Connection() {
  const [status, set] = useState("Connecting");
  useEffect(() => {
    const socket: Socket<ServerEvents, ClientEvents> = io();
    socket.on("connect", () => socket.emit("sync"));
    socket.on("ready", () => set("Online"));
    socket.on("disconnect", () => set("Reconnecting"));
    socket.on("connect_error", () => set("Offline"));
    return () => {
      socket.disconnect();
    };
  }, []);
  return (
    <span
      role="status"
      className="connection"
      data-online={status === "Online"}
    >
      {status}
    </span>
  );
}

function Arena() {
  return (
    <div className="arena" aria-hidden="true">
      <div className="grid-floor" />
      {Array.from({ length: 85 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 61.83) % 100) + "%",
            top: ((i * i * 17.31) % 98) + "%",
            opacity: 0.2 + (i % 6) * 0.1,
          }}
        />
      ))}
      {["A", "W", "E", "R"].map((letter, i) => (
        <div className={"orbit o" + i} key={letter}>
          <div className="cube">{letter}</div>
        </div>
      ))}
    </div>
  );
}

function Home() {
  const [guide, show] = useState(location.hash === "#how-to-play");
  useEffect(() => {
    const navigate = () => show(location.hash === "#how-to-play");
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return (
    <div className="home">
      <Arena />
      <header className="flex items-center justify-between">
        <a href="#" className="brand flex items-center gap-2">
          <img src="/bolt.svg" alt="" width="40" />
          OUTWORD
        </a>
        <div className="flex items-center gap-6">
          <Connection />
          <a className="help flex items-center gap-2" href="#how-to-play">
            <CircleHelp size={18} />
            How to play
          </a>
        </div>
      </header>
      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <p className="eyebrow">Multiplayer word game</p>
        <h1 aria-label="OUTWORD">
          <span>OUT</span>
          <span>WORD</span>
        </h1>
        <p className="tagline">Think fast. Find what others miss.</p>
        <div className="actions" title="Room controls unlock in Phase 2">
          <Button disabled className="primary">
            <Plus strokeWidth={3} />
            Create Game
          </Button>
          <Button disabled>
            <LogIn />
            Join Game
          </Button>
        </div>
        <div className="details flex items-center justify-center gap-4">
          <Users size={17} />
          2–100 players
          <b />
          <ShieldCheck size={17} />
          No sign-up
        </div>
      </motion.main>
      {guide && (
        <Guide
          close={() => {
            history.replaceState(null, "", location.pathname + location.search);
            show(false);
          }}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <Home />
  </MotionConfig>,
);
