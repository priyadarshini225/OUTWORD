import { Pencil, Zap } from "lucide-react";
import { nameLimit } from "../shared/contracts";
import type { ComponentProps } from "react";
export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      className={
        "action inline-flex items-center justify-center gap-3 font-bold transition " +
        className
      }
      {...props}
    />
  );
}
export function Tiles({ pattern }: { pattern: string }) {
  return (
    <div
      className="flex gap-2 justify-center"
      role="img"
      aria-label={
        "Pattern: " +
        [...pattern]
          .map((letter) => (letter === "_" ? "blank" : letter))
          .join(", ")
      }
    >
      {[...pattern].map((letter, i) => (
        <span key={i} className={letter === "_" ? "tile blank" : "tile"}>
          {letter}
        </span>
      ))}
    </div>
  );
}
export function PlayerName({
  name,
  onChange,
}: {
  name: string;
  onChange: (name: string) => void;
}) {
  return (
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
          onChange={(e) => onChange(e.currentTarget.value)}
          required
          maxLength={nameLimit}
          autoComplete="nickname"
          placeholder="Enter a nickname"
        />
        <Pencil size={15} />
      </span>
    </label>
  );
}
