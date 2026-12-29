import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  UserMinus,
  Users,
  LockKeyhole,
} from "lucide-react";
import { Button } from "./ui";
import type { Lobby as State } from "../shared/contracts";
import type { Controls } from "./useRoom";

function Invite({ code }: { code: string }) {
  const link = location.origin + "/#join/" + code;
  const [result, setResult] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setResult("Copied!");
    } catch {
      setResult("Select the link below to copy it.");
    }
  }
  return (
    <div className="panel invitation">
      <p className="eyebrow">Room code</p>
      <div className="digits">{code}</div>
      <QRCodeSVG
        value={link}
        size={170}
        marginSize={4}
        title="Scan to join this room"
      />
      <button className="copy" onClick={copy}>
        {result === "Copied!" ? <Check size={18} /> : <Copy size={18} />}
        {result === "Copied!" ? "Copied!" : "Copy invite link"}
      </button>
      {result && result !== "Copied!" && (
        <label>
          {result}
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}

export function Lobby({
  room,
  id,
  send,
  disabled,
}: { room: State; id: string } & Controls) {
  const { members, settings, locked } = room;
  const host = room.hostId === id;
  const players = members.filter((p) => p.playing);
  const active = players.filter((p) => p.connected).length;
  const hostName = members.find((p) => p.id === room.hostId)?.name;
  return (
    <div className="lobby">
      <div className="flex items-center justify-between gap-2">
        <h2>{locked ? "Roster locked" : "Game Lobby"}</h2>
        <button
          disabled={disabled}
          className="subtle"
          onClick={() => {
            if (confirm("Leave this room?")) send({ type: "leave" });
          }}
        >
          <LogOut size={16} />
          Leave
        </button>
      </div>
      <p className="summary">
        {settings.difficulty} · {settings.rounds} round
        {settings.rounds === 1 ? "" : "s"} per stage · {settings.duration}s per
        round
      </p>
      <div className="lobby-grid">
        {locked ? (
          <div className="panel invitation">
            <LockKeyhole size={42} />
            <h3>Game started</h3>
            <p>The roster is locked. Gameplay arrives in Phase 3.</p>
          </div>
        ) : (
          <Invite code={room.code} />
        )}
        <section className="panel roster">
          <h3>
            <Users size={21} /> Players{" "}
            <span>
              {players.length} / {settings.capacity}
            </span>
          </h3>
          <ul aria-label="Participants">
            {members.map((player, i) => (
              <li key={player.id}>
                <div className={"avatar color" + (i % 4)}>
                  {player.name[0].toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-bold text-white">
                    {player.name} {player.id === id && <small>(you)</small>}
                  </p>
                  <small>
                    {player.id === room.hostId ? "Host · " : ""}
                    {player.playing ? "Player" : "Spectator"}
                    {!player.connected && " · Reconnecting"}
                  </small>
                </div>
                {player.id === room.hostId ? (
                  <Crown size={19} color="#ffcd69" />
                ) : (
                  host &&
                  !locked && (
                    <button
                      aria-label={"Remove " + player.name}
                      disabled={disabled}
                      onClick={() => {
                        if (
                          confirm("Remove " + player.name + " from this room?")
                        )
                          send({ type: "kick", id: player.id });
                      }}
                    >
                      <UserMinus size={18} />
                    </button>
                  )
                )}
                <b className={player.connected ? "online" : ""} />
              </li>
            ))}
          </ul>
          {!locked && (
            <div className="mt-auto pt-4 text-center">
              <p role="status" className="hint">
                {active < 2
                  ? "Waiting for at least two connected players"
                  : host
                    ? active +
                      " players ready" +
                      (active < players.length
                        ? " · Offline seats will be released"
                        : "")
                    : "Waiting for " + hostName + " to start"}
              </p>
              {host && (
                <Button
                  className="primary w-full mt-3"
                  disabled={disabled || active < 2}
                  onClick={() => send({ type: "start" })}
                >
                  <Play size={18} fill="currentColor" />
                  Start Game
                </Button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
