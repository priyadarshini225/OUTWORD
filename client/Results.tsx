import { motion } from "framer-motion";
import { Clock3 } from "lucide-react";
import type { GameView, ResultLine } from "../shared/contracts";
import { Finale, StageBanner } from "./Tournament";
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
  const stage = game.overview[game.stage - 1];
  const outcome = stage.groups[game.group - 1];
  const tied = stage.groups.some((g) => g.tied);
  const next = game.waiting
    ? "Tie-break ends"
    : tied
      ? "Sudden death"
      : !finalRound
        ? "Next round"
        : stage.groups.filter((g) => g.winner).length > 1
          ? "Next stage"
          : "Final results";
  return (
    <section className="reveal">
      {finished ? (
        <Finale game={game} id={id} />
      ) : (
        finalRound && <StageBanner game={game} id={id} />
      )}
      <div className="result-heading">
        <h2>
          {finished
            ? "Final standings"
            : game.duel
              ? "Tie-break results"
              : "Round results"}
        </h2>
        {!finished && (
          <span>
            <Clock3 size={16} />
            {next} in {seconds}s
          </span>
        )}
      </div>
      <p className="summary">
        Group {game.group} · {game.pattern.toUpperCase()} ·{" "}
        {outcome.reason
          ? "Decided by " + outcome.reason.toLowerCase()
          : "Ranked by stage score"}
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
                {p.id === outcome.winner && (
                  <small className="block">Group winner</small>
                )}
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
      {game.duel && (
        <>
          <h3>Sudden death · {game.duelPattern?.toUpperCase()}</h3>
          <p className="hint">
            Tie-break points decide the winner separately from stage scores.
          </p>
          <Breakdown players={game.duel} sudden />
        </>
      )}
      <h3>Word breakdown</h3>
      <p className="hint">
        Each word shows how many players found it and the points each earned.
      </p>
      <Breakdown players={game.players} />
    </section>
  );
}
function Breakdown({
  players,
  sudden,
}: {
  players: ResultLine[];
  sudden?: boolean;
}) {
  return (
    <div className="breakdown">
      {players.map((p) => (
        <section className="panel answers" key={p.id}>
          <h4 className="break-words">
            {p.name} · {sudden ? p.points + " pts" : p.count}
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
  );
}
