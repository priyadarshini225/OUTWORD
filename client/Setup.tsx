import { useState } from "react";
import {
  ArrowLeft,
  ChevronsRight,
  Clock3,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Layers3,
  Minus,
  Pencil,
  Plus,
  Shield,
  Timer,
  Users,
  Zap,
} from "lucide-react";
import {
  defaults,
  lengths,
  nameLimit,
  rules,
  type Difficulty,
} from "../shared/contracts";
import { groupSizes } from "../shared/groupSizes";
import type { Controls } from "./useRoom";
import { Button } from "./ui";

const badges = { Easy: Shield, Medium: Zap, Hard: Flame };
const levels = Object.keys(lengths) as Difficulty[];
const roundOptions = Array.from(
  { length: rules.rounds[1] - rules.rounds[0] + 1 },
  (_, i) => i + rules.rounds[0],
);

function Setting({
  field,
  value,
  change,
}: {
  field: "capacity" | "duration";
  value: string;
  change: (s: string) => void;
}) {
  const [min, max] = rules[field];
  const players = field === "capacity";
  const title = players ? "Player capacity" : "Round time";
  const unit = players ? "players" : "seconds";
  const current = Math.min(max, Math.max(min, Number(value)));
  const set = (n: number) => change(String(n));
  return (
    <div className="setting">
      <div className="setting-line">
        <label htmlFor={field}>
          {players ? <Users /> : <Timer />}
          {title}
        </label>
        <div className="stepper">
          <button
            type="button"
            aria-label={"Decrease " + unit}
            disabled={current <= min}
            onClick={() => set(current - 1)}
          >
            <Minus />
          </button>
          <input
            type="number"
            id={field}
            name={field}
            inputMode="numeric"
            min={min}
            max={max}
            required
            value={value}
            onChange={(e) => change(e.currentTarget.value)}
          />
          {!players && <span>s</span>}
          <button
            type="button"
            aria-label={"Increase " + unit}
            disabled={current >= max}
            onClick={() => set(current + 1)}
          >
            <Plus />
          </button>
        </div>
      </div>
      {players ? (
        <div className="capacity-track">
          <input
            type="range"
            aria-label="Player capacity slider"
            min={min}
            max={max}
            value={current}
            onChange={(e) => change(e.currentTarget.value)}
            style={{
              backgroundSize:
                (100 * (current - min)) / (max - min) + "% 6px, 100% 6px",
            }}
          />
          <div aria-hidden="true">
            <span>{min}</span>
            <span>25</span>
            <span>50</span>
            <span>75</span>
            <span>{max}</span>
          </div>
        </div>
      ) : (
        <div className="presets">
          {[min, 75, 90, 105, max].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={Number(value) === t}
              onClick={() => set(t)}
            >
              {t}s
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PathPreview({
  capacity,
  rounds,
  duration,
}: {
  capacity: number;
  rounds: number;
  duration: number;
}) {
  const stages: number[][] = [];
  const valid =
    Number.isInteger(capacity) &&
    capacity >= rules.capacity[0] &&
    capacity <= rules.capacity[1] &&
    Number.isInteger(duration) &&
    duration >= rules.duration[0] &&
    duration <= rules.duration[1];
  if (valid)
    for (let n = capacity; n > 1;) {
      const groups = groupSizes(n);
      stages.push(groups);
      n = groups.length;
    }
  const minutes = Math.ceil(
    (stages.length *
      (rules.introSeconds + rounds * (duration + rules.resultsSeconds))) /
      60,
  );
  return (
    <section className="preview" aria-label="Tournament preview">
      <img src="/cup.svg" alt="" className="prize" />
      <h3 className="eyebrow">Tournament path</h3>
      <div aria-live="polite" aria-atomic="true">
        {valid ? (
          <>
            <p>
              {capacity} players at capacity · {stages.length}{" "}
              {stages.length === 1 ? "stage" : "stages"}
            </p>
            <ol key={capacity}>
              {stages.map((sizes, i) => {
                const low = sizes[sizes.length - 1],
                  high = sizes[0];
                return (
                  <li key={i}>
                    <div className="node">
                      <Users />
                    </div>
                    <strong>
                      {sizes.length === 1 ? "Final" : sizes.length + " groups"}
                    </strong>
                    <small>
                      {low === high ? low : low + "–" + high} players
                      {sizes.length > 1 ? " each" : ""}
                    </small>
                  </li>
                );
              })}
              <li>
                <div className="node">
                  <Crown />
                </div>
                <strong>Champion</strong>
                <small>1 winner</small>
              </li>
            </ol>
            <p className="preview-time">
              <Clock3 size={16} /> About {minutes} min at capacity, plus
              tie-breaks
            </p>
          </>
        ) : (
          <p>Choose 2–100 players and 60–120 seconds.</p>
        )}
      </div>
    </section>
  );
}

export function Setup({ send, disabled }: Controls) {
  const [name, setName] = useState("");
  const [playing, setPlaying] = useState(defaults.playingHost);
  const [capacity, setCapacity] = useState(String(defaults.capacity));
  const [duration, setDuration] = useState(String(defaults.duration));
  const [rounds, setRounds] = useState(defaults.rounds);
  const [difficulty, setDifficulty] = useState(defaults.difficulty);
  const numbers = {
    capacity: Number(capacity),
    duration: Number(duration),
    rounds,
  };
  return (
    <form
      className="setup"
      onSubmit={(event) => {
        event.preventDefault();
        send({
          type: "create",
          name,
          settings: { ...numbers, difficulty, playingHost: playing },
        });
      }}
    >
      <div className="config">
        <div className="setup-heading">
          <a href="#" className="subtle">
            <ArrowLeft size={16} /> Home
          </a>
          <h2>
            Match <span>setup</span>
          </h2>
        </div>
        <div className="identity">
          <label>
            <span className="crest" aria-hidden="true">
              {Array.from(name.trim())[0]?.toUpperCase() || (
                <Zap fill="currentColor" />
              )}
            </span>
            <span className="handle">
              Your nickname
              <input
                aria-label="Your name"
                name="nickname"
                value={name}
                onChange={(e) => setName(e.currentTarget.value)}
                required
                maxLength={nameLimit}
                autoComplete="nickname"
                placeholder="Enter a nickname"
              />
              <Pencil size={15} />
            </span>
          </label>
          <div className="roles" role="group" aria-label="Your role">
            <button
              type="button"
              aria-pressed={playing}
              onClick={() => setPlaying(true)}
            >
              <Gamepad2 />
              Play
            </button>
            <button
              type="button"
              aria-pressed={!playing}
              onClick={() => setPlaying(false)}
            >
              <Eye />
              Spectate
            </button>
          </div>
        </div>
        <Setting field="capacity" value={capacity} change={setCapacity} />
        <div className="timing">
          <fieldset>
            <legend>
              <Layers3 />
              Rounds per stage
            </legend>
            <div className="round-options">
              {roundOptions.map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={rounds === n}
                  onClick={() => setRounds(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
          <Setting field="duration" value={duration} change={setDuration} />
        </div>
        <fieldset>
          <legend>
            <Zap />
            Starting difficulty
          </legend>
          <div className="levels">
            {levels.map((level) => {
              const Icon = badges[level];
              return (
                <button
                  type="button"
                  className={level.toLowerCase()}
                  key={level}
                  aria-pressed={difficulty === level}
                  onClick={() => setDifficulty(level)}
                >
                  <Icon />
                  <span>
                    {level}
                    <small>{lengths[level].join("–")} letters</small>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <PathPreview {...numbers} />
      <Button className="primary launch" disabled={disabled}>
        Create Room <ChevronsRight />
      </Button>
    </form>
  );
}
