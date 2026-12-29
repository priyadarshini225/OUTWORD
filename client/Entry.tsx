import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Users,
  Layers3,
  Gamepad2,
  Eye,
} from "lucide-react";
import {
  defaults,
  lengths,
  rules,
  nameLimit,
  codeLength,
  type Difficulty,
} from "../shared/contracts";
import type { Controls } from "./useRoom";
import { Button } from "./ui";

function Choice({
  options,
  value,
  select,
  label,
}: {
  options: string[];
  value: string;
  select: (v: string) => void;
  label: string;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="segments">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => select(option)}
          >
            {option === "Play" ? (
              <Gamepad2 size={17} />
            ) : option === "Spectate" ? (
              <Eye size={17} />
            ) : null}
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
const numeric = [
  { field: "capacity", title: "Players", icon: Users },
  { field: "rounds", title: "Rounds", icon: Layers3 },
  { field: "duration", title: "Seconds", icon: Clock3 },
] as const;
export function Entry({
  create,
  code,
  disabled,
  send,
}: { create: boolean; code: string } & Controls) {
  const [difficulty, setDifficulty] = useState<Difficulty>(defaults.difficulty);
  const [role, setRole] = useState("Play");
  const [estimate,setEstimate]=useState({...defaults})
  const stages=estimate.capacity>25?3:estimate.capacity>5?2:1
  const minutes=Math.ceil(stages*(rules.introSeconds+estimate.rounds*(estimate.duration+rules.resultsSeconds))/60)
  return (
    <form
      className="panel entry"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("nickname"));
        send(
          create
            ? {
                type: "create",
                name,
                settings: {
                  capacity: Number(data.get("capacity")),
                  duration: Number(data.get("duration")),
                  rounds: Number(data.get("rounds")),
                  difficulty,
                  playingHost: role === "Play",
                },
              }
            : { type: "join", name, code: String(data.get("code")) },
        );
      }}
    >
      <a className="subtle" href="#">
        <ArrowLeft size={16} /> Home
      </a>
      <h2>{create ? "Create Game" : "Join Game"}</h2>
      {!create && (
        <label>
          Room code
          <input
            name="code"
            className="code"
            required
            placeholder="ABC234"
            autoComplete="off"
            defaultValue={code}
            maxLength={codeLength}
            minLength={codeLength}
          />
        </label>
      )}
      <label>
        Your name
        <input
          name="nickname"
          required
          placeholder="Enter a nickname"
          autoComplete="nickname"
          maxLength={nameLimit}
        />
      </label>
      {create && (
        <>
          <div className="numbers">
            {numeric.map(({ field, title, icon: Icon }) => (
              <label key={field}>
                <span className="flex items-center gap-1">
                  <Icon size={15} />
                  {title}
                </span>
                <input
                  type="number"
                  required
                  inputMode="numeric"
                  min={rules[field][0]}
                  max={rules[field][1]}
                  defaultValue={defaults[field]}
                  onChange={e=>setEstimate({...estimate,[field]:e.currentTarget.valueAsNumber})}
                  name={field}
                />
                <small>{rules[field].join("–")}</small>
              </label>
            ))}
          </div>
          <p className="hint">
            Maximum players · Rounds per stage · Seconds per round
          </p>
          <Choice
            label="Starting difficulty"
            value={difficulty}
            options={Object.keys(lengths)}
            select={(value) => setDifficulty(value as Difficulty)}
          />
          <Choice
            label="Your role"
            value={role}
            options={["Play", "Spectate"]}
            select={setRole}
          />
          <p className="hint estimate" aria-live="polite"><Clock3 size={15}/> {Number.isFinite(minutes)&&minutes>0?`About ${minutes} min at capacity, plus tie-breaks`:'Enter your settings to estimate play time'}</p>
        </>
      )}
      <Button className="primary w-full" disabled={disabled}>
        {create ? "Create Room" : "Join Room"}
        <ArrowRight size={20} />
      </Button>
    </form>
  );
}
