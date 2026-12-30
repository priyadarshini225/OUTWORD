import { createRoot } from "react-dom/client";
import { useEffect, useLayoutEffect, useState } from "react";
import { motion, MotionConfig } from "framer-motion";
import { CircleHelp, Plus, LogIn, Users, ShieldCheck } from "lucide-react";
import { useRoom } from "./useRoom";
import { Entry } from "./Entry";
import { Lobby } from "./Lobby";
import { Gameplay } from "./Gameplay";
import "./rooms.css";
import { Guide } from "./Guide";
import { Playbook } from "./Playbook";
import { ChevronsDown, Volume2, VolumeX } from "lucide-react";
import { useSound } from "./useSound";
import { Button } from "./ui";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "./style.css";
import "./setup.css";
import "./join.css";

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

function Landing() {
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
    >
      <p className="eyebrow">Multiplayer word game</p>
      <h1 className="wordmark" aria-label="OUTWORD">
        <span>OUT</span>
        <span>WORD</span>
      </h1>
      <p className="tagline">Think fast. Find what others miss.</p>
      <div className="actions">
        <Button onClick={() => (location.hash = "create")} className="primary">
          <Plus strokeWidth={3} />
          Create Game
        </Button>
        <Button onClick={() => (location.hash = "join")}>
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
  );
}
function Home() {
  const [route, navigate] = useState(location.hash);
  const [guide, show] = useState(location.hash === "#how-to-play");
  const {
    room,
    id,
    status,
    disabled,
    error,
    setError,
    send,
    game,
    submit,
    watch,
    words,
    offset,
  } = useRoom();
  const { muted, toggle } = useSound(room, game, id, status === "Online");
  useEffect(() => {
    const update = () => {
      navigate(location.hash);
      setError("");
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [setError]);
  useEffect(() => {
    if (room) navigate("");
  }, [room]);
  const create = route === "#create";
  const join = route === "#join" || route.startsWith("#join/");
  const content = room || create || join;
  useLayoutEffect(() => {
    if (create || join) window.scrollTo({ top: 0, behavior: "instant" });
  }, [create, join]);
  return (
    <>
      <div
        id="top"
        className={
          game
            ? "home interior playing"
            : (create || join) && !room
              ? "home interior setting-up"
              : content
                ? "home interior"
                : "home"
        }
      >
        <Arena />
        <header className="flex items-center justify-between">
          <a href="#" className="brand flex items-center gap-2">
            <img src="/bolt.svg" alt="" width="40" />
            OUTWORD
          </a>
          <div className="flex items-center gap-6">
            <span
              role="status"
              className="connection"
              data-online={status === "Online"}
            >
              {status}
            </span>
            <button
              className="sound-toggle"
              type="button"
              onClick={toggle}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              title={muted ? "Unmute sound effects" : "Mute sound effects"}
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
            <button
              aria-label="How to play"
              className="help flex items-center gap-2"
              onClick={() => show(true)}
            >
              <CircleHelp size={18} />
              <span>How to play</span>
            </button>
          </div>
        </header>
        {status === "Inactive" ? (
          <div role="alert" className="notice">
            Active in another tab.
            <button className="resume" onClick={() => location.reload()}>
              Use this tab
            </button>
          </div>
        ) : (
          error &&
          status !== "Reconnecting" && (
            <div role="alert" className="notice">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss">
                ×
              </button>
            </div>
          )
        )}
        {status === "Reconnecting" && (
          <div role="alert" className="notice">
            Connection lost. Reconnecting…
          </div>
        )}
        {content ? (
          <motion.main
            className="workspace"
            aria-label={
              game
                ? "Tournament game"
                : room
                  ? "Room lobby"
                  : create
                    ? "Create game"
                    : "Join game"
            }
            key={room?.code ?? route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="sr-only">
              {game
                ? "OUTWORD tournament"
                : room
                  ? "Room lobby"
                  : create
                    ? "Create game"
                    : "Join game"}
            </h1>
            {room && game ? (
              <Gameplay
                {...{
                  room,
                  game,
                  id,
                  submit,
                  words,
                  send,
                  disabled,
                  offset,
                  watch,
                }}
              />
            ) : room ? (
              <Lobby room={room} id={id} disabled={disabled} send={send} />
            ) : (
              <Entry
                create={create}
                code={route.slice(6, 12).toUpperCase()}
                disabled={disabled}
                send={send}
              />
            )}
          </motion.main>
        ) : (
          <>
            <Landing />
            <a className="explore" href="#learn">
              Explore the game <ChevronsDown size={18} />
            </a>
          </>
        )}
        {guide && (
          <Guide
            close={() => {
              if (location.hash === "#how-to-play")
                history.replaceState(null, "", "/");
              show(false);
            }}
          />
        )}
      </div>
      {!content && <Playbook />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <Home />
  </MotionConfig>,
);
