import { ArrowLeft, ArrowRight } from "lucide-react";
import { nameLimit, codeLength } from "../shared/contracts";
import type { Controls } from "./useRoom";
import { Button } from "./ui";
import { Setup } from "./Setup";
export function Entry({
  create,
  code,
  disabled,
  send,
}: { create: boolean; code: string } & Controls) {
  if (create) return <Setup disabled={disabled} send={send} />;
  return (
    <form
      className="panel entry"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("nickname"));

        send({ type: "join", name, code: String(data.get("code")) });
      }}
    >
      <a className="subtle" href="#">
        <ArrowLeft size={16} /> Home
      </a>
      <h2>Join Game</h2>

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

      <Button className="primary w-full" disabled={disabled}>
        Join Room
        <ArrowRight size={20} />
      </Button>
    </form>
  );
}
