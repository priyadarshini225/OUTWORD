import { useState } from "react";
import { ArrowLeft, ChevronsRight, Ticket } from "lucide-react";
import { codeLength } from "../shared/contracts";
import type { Controls } from "./useRoom";
import { Button, PlayerName } from "./ui";
import { Setup } from "./Setup";

function RoomCode({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const [cursor, setCursor] = useState(value.length);
  return (
    <div className="join-code">
      <div className="code-heading">
        <label htmlFor="room-key">
          <Ticket size={21} />
          Room code
        </label>
        <span aria-hidden="true">
          {value.length} / {codeLength}
        </span>
      </div>
      <div className="code-track">
        {Array.from({ length: codeLength }, (_, i) => (
          <span
            aria-hidden="true"
            key={i}
            data-filled={i < value.length}
            data-current={i === Math.min(cursor, codeLength - 1)}
          />
        ))}
        <input
          id="room-key"
          aria-describedby="code-tip"
          name="code"
          required
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            change(e.currentTarget.value);
            setCursor(e.currentTarget.selectionStart ?? 0);
          }}
          onSelect={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
          minLength={codeLength}
          maxLength={codeLength}
        />
      </div>
      <p id="code-tip">Enter the six-character code from your host.</p>
    </div>
  );
}

function Join({ code, disabled, send }: Controls & { code: string }) {
  const [name, setName] = useState("");
  const [key, setKey] = useState(code);
  return (
    <form
      className="setup join-arena"
      onSubmit={(event) => {
        event.preventDefault();
        send({ type: "join", name, code: key });
      }}
    >
      <div className="setup-heading">
        <a className="subtle" href="#">
          <ArrowLeft size={16} /> Home
        </a>
        <h2>
          Join <span>Game</span>
        </h2>
      </div>
      <div
        className="portal"
        aria-hidden="true"
        data-full={key.length === codeLength}
      >
        <img src="/portal.svg" alt="" width="600" height="500" />
        <div className="gate-lights">
          {Array.from({ length: codeLength }, (_, i) => (
            <i key={i} data-lit={i < key.length} />
          ))}
        </div>
      </div>
      <RoomCode value={key} change={setKey} />
      <div className="identity">
        <PlayerName name={name} onChange={setName} />
      </div>
      <Button className="primary launch" disabled={disabled}>
        Join Room <ChevronsRight />
      </Button>
    </form>
  );
}

export function Entry({
  create,
  code,
  disabled,
  send,
}: { create: boolean; code: string } & Controls) {
  if (create) return <Setup disabled={disabled} send={send} />;

  return <Join code={code} disabled={disabled} send={send} />;
}
