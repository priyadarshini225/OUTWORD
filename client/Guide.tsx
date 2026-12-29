import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Tiles, Button } from "./ui";
export function Guide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="title">
      <button
        aria-label="Close"
        className="absolute top-5 right-5 p-1"
        onClick={close}
      >
        <X />
      </button>
      <h2 id="title" className="text-3xl font-bold mb-6">
        How to play
      </h2>
      <Tiles pattern="_A_E" />
      <ol className="grid gap-4 my-6">
        <li>
          <strong>1. Fill the blanks</strong>Find as many words as you can
          before time runs out. GAME, CAKE and LAKE all fit. Each word counts
          once per player. Wrong guesses cost nothing.
        </li>
        <li>
          <strong>2. Find what others miss</strong>Each word is worth 100 points
          split among everyone in your group who found it. If two of you find
          CAKE, you get 50 each. Find MAZE alone and earn 100.
        </li>
        <li>
          <strong>3. Win your group</strong>Answers appear when time runs out.
          Lead your group across the stage to advance. Ties go to the most
          exclusive words, then 30 seconds of sudden death. Scores reset each
          stage. Win the final to become champion.
        </li>
        <li>
          <strong>4. Break a tie</strong>Sudden death compares points, then
          exclusive words, then the earliest valid answer. A random order fixed
          before play settles any remaining tie.
        </li>
      </ol>
      <Button className="primary w-full" onClick={close}>
        Got it
      </Button>
    </dialog>
  );
}
