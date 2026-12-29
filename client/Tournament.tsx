import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Trophy, Network, Radio, X, Medal, Zap } from "lucide-react";
import type { GameView, GroupSummary } from "../shared/contracts";
import "./tournament.css";

type Viewer = { game: GameView; id: string };
function label(group: GroupSummary, id?: string) {
  return group.members.find((p) => p.id === id)?.name;
}
function decision(group: GroupSummary) {
  if (group.empty) return "No eligible player";
  if (group.tied)
    return "Tie · " + group.tied.map((id) => label(group, id)).join(", ");
  if (group.winner) return "Winner · " + label(group, group.winner);
  return "In progress";
}

export function TournamentBar({
  game,
  id,
  watch,
  disabled,
}: Viewer & { watch: (group: number) => void; disabled: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const stage = game.overview[game.stage - 1];
  const group = stage.groups.find((g) => g.members.some((p) => p.id === id));
  const tied = stage.groups.some((g) => g.tied);
  const spectator =
    !group ||
    ((game.waiting || game.sudden) && tied && !group.tied?.includes(id));
  const eliminated =
    !group &&
    game.overview[0].groups.some((g) => g.members.some((p) => p.id === id));
  return (
    <div className="tour-bar">
      <button className="subtle" onClick={() => ref.current?.showModal()}>
        <Network size={16} />
        Tournament
      </button>
      {spectator && game.phase !== "complete" && (
        <label>
          <Radio size={16} />
          {eliminated ? "Eliminated · " : ""}Spectating
          {stage.groups.length > 1 && (
            <select
              aria-label="Watch group"
              disabled={disabled}
              value={game.group}
              onChange={(e) => watch(Number(e.target.value))}
            >
              {stage.groups.map((g, i) => (
                <option key={i} value={i + 1}>
                  Group {i + 1}
                  {g.tied ? " · Tie" : ""}
                </option>
              ))}
            </select>
          )}
        </label>
      )}
      <dialog className="bracket" ref={ref} aria-labelledby="overview-title">
        <button
          aria-label="Close overview"
          className="absolute top-5 right-5"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h3 id="overview-title">Tournament overview</h3>
        {game.overview.map((stage) => (
          <section key={stage.stage}>
            <h4>
              Stage {stage.stage} · {stage.difficulty}
              {stage.groups.length === 1 ? " · Final" : ""}
            </h4>
            {stage.groups.map((g, i) => (
              <div className="bracket-row" key={i}>
                <strong>Group {i + 1}</strong>
                <p>
                  {g.members
                    .map((m) => m.name + (m.id === id ? " (you)" : ""))
                    .join(" · ")}
                </p>
                <small>{decision(g)}</small>
              </div>
            ))}
          </section>
        ))}
      </dialog>
    </div>
  );
}
function Burst() {
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 32 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37) % 100) + "%",
            animationDelay: (i % 7) * 0.13 + "s",
            background: ["#59fbff", "#fbc35c", "#b495ff", "#407aff"][i % 4],
          }}
        />
      ))}
    </div>
  );
}

export function StageBanner({ game, id }: Viewer) {
  const current = game.overview[game.stage - 1];
  const group = current.groups[game.group - 1];
  const qualified = group.winner === id;
  const competing = !!label(group, id);
  const ties = current.groups.some((g) => g.tied);
  const winners = current.groups.filter((g) => g.winner).length;
  const heading = group.tied
    ? "Sudden death"
    : group.empty
      ? "No eligible qualifier"
      : qualified
        ? "You won your group"
        : label(group, group.winner) + " won Group " + game.group;
  const message = group.tied
    ? group.tied.map((p) => label(group, p)).join(" · ") +
      " compete for 30 seconds."
    : ties
      ? "Waiting for the remaining tie-breaks."
      : winners > 1
        ? "Stage " +
          (game.stage + 1) +
          " · " +
          game.nextDifficulty +
          " · " +
          winners +
          " qualifiers"
        : winners === 1
          ? "One qualifier remains."
          : "No players can advance.";
  return (
    <motion.section
      className="stage-banner"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {qualified && <Burst />}
      {group.tied ? <Zap /> : <Medal />}
      <div>
        <h3>{heading}</h3>
        <p>
          {competing && group.tied && !group.tied.includes(id)
            ? "You were eliminated. "
            : competing && !qualified && !group.tied
              ? "You were eliminated. "
              : ""}
          {message}
        </p>
      </div>
    </motion.section>
  );
}
export function Finale({ game, id }: Viewer) {
  const stats = game.statistics ?? [];
  const [selected, select] = useState(id);
  const champion = stats.find((p) => p.id === game.champion);
  const player = stats.find((p) => p.id === selected) ?? champion ?? stats[0];
  return (
    <div className="finale">
      <div className="champion">
        {champion && <Burst />}
        <motion.div
          initial={{ scale: 0.65 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", bounce: 0.45 }}
        >
          <Trophy size={50} strokeWidth={1.7} />
        </motion.div>
        <p className="eyebrow">
          {champion ? "Tournament champion" : "Tournament ended"}
        </p>
        <h2>{champion?.name ?? "No eligible players"}</h2>
        {champion && (
          <p>
            {champion.id === id
              ? "You won OUTWORD!"
              : champion.words +
                " words · " +
                champion.exclusive +
                " exclusive"}
          </p>
        )}
      </div>
      {player && (
        <section className="panel performance">
          <label>
            Player stats
            <select
              aria-label="Player stats"
              value={player.id}
              onChange={(e) => select(e.target.value)}
            >
              {stats.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.id === id ? " (you)" : ""}
                </option>
              ))}
            </select>
          </label>
          {Object.entries({
            "Stage reached": player.stage,
            "Valid words": player.words,
            Exclusive: player.exclusive,
            "Best round": player.best,
          }).map(([name, value]) => (
            <div key={name}>
              <strong>{value}</strong>
              <small>{name}</small>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
