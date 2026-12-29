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
      aria-label={pattern.replaceAll("_", " blank ")}
    >
      {[...pattern].map((letter, i) => (
        <span key={i} className={letter === "_" ? "tile blank" : "tile"}>
          {letter}
        </span>
      ))}
    </div>
  );
}
