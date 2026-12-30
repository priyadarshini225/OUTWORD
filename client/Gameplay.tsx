import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  LogOut,
  Users,
  AlertCircle,
  Radio,
} from "lucide-react";
import type { GameView, Lobby, WordReply } from "../shared/contracts";
import type { Controls } from "./useRoom";
import { Tiles } from "./ui";
import { Results } from "./Results";
import "./game.css";
import { TournamentBar } from "./Tournament";
import { sounds } from "./audio";
import { wordCue } from "./soundEvents";
import { useCountdown } from "./useSound";

type PlayProps = Controls & {
  room: Lobby;
  game: GameView;
  id: string;
  offset: number;
  words: string[];
  submit: (word: string) => Promise<WordReply>;
  watch: (group: number) => void;
};
function useClock(game: GameView, offset: number) {
  const remaining = () =>
    Math.max(
      0,
      Math.min(
        game.deadline - game.startedAt,
        game.deadline - Date.now() - offset,
      ),
    );
  const [, refresh] = useState(0);
  useEffect(() => {
    if (game.phase === "complete") return;
    const timer = setInterval(
      () => refresh(Math.ceil(remaining() / 1000)),
      100,
    );
    return () => clearInterval(timer);
  }, [game.phase, game.deadline, offset]);
  const ms = remaining();
  return {
    seconds: Math.ceil(ms / 1000),
    fraction: Math.min(1, ms / Math.max(1, game.deadline - game.startedAt)),
  };
}
function Roster({ room, game, id }: Pick<PlayProps, "room" | "game" | "id">) {
  return (
    <section className="panel team">
      <h3>
        <Users size={19} />
        Group {game.group}
        {game.phase === "active" && <small>Words</small>}
      </h3>
      {game.players.map((p, i) => {
        const connected = room.members.find((m) => m.id === p.id)?.connected;
        return (
          <div key={p.id} className={"member " + (p.id === id ? "self" : "")}>
            <span className={"avatar color" + (i % 4)}>
              {Array.from(p.name)[0].toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 break-words">
              {p.name}
              {p.id === id && <small> (you)</small>}
              {!connected && <small className="block">Offline</small>}
            </span>
            {game.phase === "active" && (
              <motion.b
                key={p.count}
                initial={{ scale: 1.25 }}
                animate={{ scale: 1 }}
              >
                {p.count}
              </motion.b>
            )}
          </div>
        );
      })}
    </section>
  );
}
function WordInput({
  submit,
  disabled,
  words,
}: Pick<PlayProps, "submit" | "disabled" | "words">) {
  const [feedback, setFeedback] = useState<WordReply>();
  const sequence = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <form
        className="guess"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = field.current;
          if (!input || disabled || !input.value.trim()) return;
          const attempt = ++sequence.current;
          const value = input.value;
          input.value = "";
          input.focus({ preventScroll: true });
          const result = await submit(value);
          if (field.current === input && sequence.current === attempt) {
            setFeedback(result);
            void sounds.play(wordCue(result));
          }
        }}
      >
        <input
          ref={field}
          autoFocus
          disabled={disabled}
          placeholder="Type a word"
          aria-label="Your word"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoComplete="off"
          maxLength={32}
          enterKeyHint="send"
          onFocus={(e) => {
            const input = e.currentTarget;
            if (innerWidth < 760)
              setTimeout(() => input.scrollIntoView({ block: "nearest" }), 250);
          }}
        />
        <button
          aria-label="Submit word"
          type="submit"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
        >
          <ArrowRight strokeWidth={3} />
        </button>
      </form>
      <div aria-live="polite" className="feedback">
        {feedback &&
          ("word" in feedback ? (
            <motion.span
              key={sequence.current}
              initial={{ y: 5 }}
              animate={{ y: 0 }}
            >
              <CheckCircle2 size={16} />
              {feedback.word.toUpperCase()} accepted
            </motion.span>
          ) : (
            <motion.span
              key={sequence.current}
              className="invalid"
              animate={{ x: [0, -4, 4, -2, 0] }}
            >
              <AlertCircle size={16} />
              {feedback.error}
            </motion.span>
          ))}
      </div>
      <section className="accepted">
        <h3>
          Your words <small>{words.length}</small>
        </h3>
        <div
          className="chips"
          tabIndex={0}
          role="region"
          aria-label="Accepted words"
        >
          {words.length ? (
            [...words].reverse().map((word) => (
              <motion.span
                key={word}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {word}
              </motion.span>
            ))
          ) : (
            <p>Accepted words will appear here.</p>
          )}
        </div>
      </section>
    </>
  );
}
export function Gameplay(props: PlayProps) {
  const { game, room, id, send, disabled, offset } = props;
  const { seconds, fraction } = useClock(game, offset);
  useCountdown(game, seconds, disabled);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [game.phase]);
  const me = game.players.find((p) => p.id === id);
  const time = [Math.floor(seconds / 60), seconds % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  return (
    <div className="match">
      <div className="match-meta">
        <span>Stage {game.stage}</span>
        <span>
          {game.sudden
            ? "Sudden death"
            : `Round ${game.round} / ${room.settings.rounds}`}
        </span>
        <span>{game.overview[game.stage - 1].difficulty}</span>
        <button
          className="subtle"
          disabled={disabled}
          onClick={() => {
            if (
              game.phase === "complete" ||
              confirm("Leave the match? You cannot rejoin after leaving.")
            )
              send({ type: "leave" });
          }}
        >
          <LogOut size={16} />
          {game.phase === "complete" ? "Home" : "Leave"}
        </button>
      </div>
      <TournamentBar
        game={game}
        id={id}
        watch={props.watch}
        disabled={disabled}
      />
      {game.phase === "intro" ? (
        <div className="intro">
          <p className="eyebrow">{me ? "Your group" : "Spectating"}</p>
          <h2>Group {game.group}</h2>
          <Roster {...props} />
          <p>Starting in</p>
          <motion.strong
            key={seconds}
            initial={{ scale: 1.3 }}
            animate={{ scale: 1 }}
          >
            {seconds}
          </motion.strong>
        </div>
      ) : game.phase === "active" ? (
        <div className="arena-layout">
          <section className="panel board">
            <div className={"clock " + (seconds <= 10 ? "urgent" : "")}>
              <Clock3 size={21} />
              <time role="timer" dateTime={"PT" + seconds + "S"}>
                {time}
              </time>
              <span className="sr-only" aria-live="polite">
                {[30, 10, 5].includes(seconds) ? seconds + " seconds left" : ""}
              </span>
              {me ? (
                <small>
                  Stage score <strong>{me.total}</strong>
                </small>
              ) : (
                <small>
                  <Radio size={17} /> Spectating
                </small>
              )}
            </div>
            <div className="gauge">
              <div style={{ transform: "scaleX(" + fraction + ")" }} />
            </div>
            <div
              className="pattern"
              style={{
                fontSize: "min(72px," + 87 / game.pattern.length + "cqw)",
              }}
            >
              <Tiles pattern={game.pattern.toUpperCase()} />
            </div>
            {me ? (
              <WordInput
                key={game.roundId}
                {...props}
                disabled={disabled || !seconds}
              />
            ) : (
              <p className="hint">Answers appear when the timer ends.</p>
            )}
          </section>
          <Roster {...props} />
        </div>
      ) : (
        <Results
          key={game.roundId}
          game={game}
          id={id}
          seconds={seconds}
          finalRound={game.round === room.settings.rounds}
        />
      )}
    </div>
  );
}
