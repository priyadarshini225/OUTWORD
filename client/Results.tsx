import { motion } from "framer-motion";
import { Clock3 } from "lucide-react";
import type { GameView } from "../shared/contracts";
type Reveal = Extract<GameView, { phase: "results" | "complete" }>;
export function Results({
  game,
  id,
  seconds,
  finalRound,
}: {
  game: Reveal;
  id: string;
  seconds: number;
  finalRound: boolean;
}) {
  const finished = game.phase === "complete";
  return (
    <section className="reveal">
      <div className="result-heading">
        <h2>{finished ? "Stage standings" : "Round results"}</h2>
        {!finished && (
          <span>
            <Clock3 size={16} />
            {finalRound ? "Standings" : "Next round"} in {seconds}s
          </span>
        )}
      </div>
      <p className="summary">
        Group {game.group} · {game.pattern.toUpperCase()} ·{" "}
        {finished ? "Stage complete" : "Ranked by stage score"}
      </p>
      <div className="panel scores">
        <div className="score-line labels">
          <span>Player</span>
          <span>Round</span>
          <span>Stage</span>
        </div>
        {game.players.map((p, i) => (
          <motion.div
            className={"score-line " + (p.id === id ? "self" : "")}
            key={p.id}
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.09 }}
          >
            <div>
              <b>{p.rank}</b>
              <span className="break-words min-w-0">
                {p.name}
                {p.id === id ? " (you)" : ""}
              </span>
            </div>
            <motion.span
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.09 }}
            >
              +{p.points}
            </motion.span>
            <strong>{p.total}</strong>
          </motion.div>
        ))}
      </div>
      <h3>Word breakdown</h3>
      <p className="hint">
        Each word shows how many players found it and the points each earned.
      </p>
      <div className="breakdown">
        {game.players.map((p) => (
          <section className="panel answers" key={p.id}>
            <h4 className="break-words">
              {p.name} · {p.count}
            </h4>
            {!p.count && <p className="hint">No words submitted</p>}
            {p.answers.map((a) => (
              <div key={a.word}>
                <strong>{a.word.toUpperCase()}</strong>
                <small className={a.shared === 1 ? "unique" : ""}>
                  {a.shared === 1 ? "1 player" : a.shared + " players"}
                </small>
                <span>+{a.points}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
