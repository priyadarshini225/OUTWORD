import { useState, useEffect, useRef } from "react";
import type { GameView, Lobby } from "../shared/contracts";
import { sounds } from "./audio";
import { clockCue, lobbyCue, transitionCues } from "./soundEvents";

export function useSound(
  room: Lobby | undefined,
  game: GameView | undefined,
  id: string,
  online: boolean,
) {
  const [muted, setMuted] = useState(sounds.muted);
  const prior = useRef<{ room?: Lobby; game?: GameView; online: boolean }>({
    online: false,
  });
  useEffect(() => {
    sounds.preload();
    function unlock(event: Event) {
      if (event.isTrusted) sounds.unlock();
    }
    function click(event: MouseEvent) {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const button = event.target.closest("button:enabled,a[href]");
      if (!button || button.closest(".guess,.sound-toggle")) return;
      sounds.unlock();
      void sounds.play("click");
    }
    function silence() {
      if (document.hidden) sounds.stop();
    }
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("click", click, true);
    document.addEventListener("visibilitychange", silence);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("visibilitychange", silence);
      sounds.stop();
    };
  }, []);
  useEffect(() => {
    const before = prior.current;
    prior.current = { room, game, online };
    if (!online || !room) {
      if (before.room || (before.online && !online)) sounds.stop();
      return;
    }
    // Initial snapshots and reconnects describe existing state, not new events.
    if (!before.online || before.room?.code !== room.code) return;
    if (!game) {
      const cue = lobbyCue(before.room, room);
      if (cue) void sounds.play(cue);
    } else if (before.game !== game) {
      const cues = transitionCues(before.game, game, id);
      if (cues.length) void sounds.play(...cues);
    }
  }, [room, game, id, online]);
  return {
    muted,
    toggle: () => {
      sounds.setMuted(!muted);
      setMuted(sounds.muted);
      if (!sounds.muted) void sounds.play("click");
    },
  };
}

export function useCountdown(
  game: GameView,
  seconds: number,
  disabled: boolean,
) {
  const last = useRef<{ round: string; seconds: number }>(undefined);
  useEffect(() => {
    const prior = last.current;
    if (prior?.round === game.roundId && prior.seconds <= seconds) return;
    last.current = { round: game.roundId, seconds };
    const cue = clockCue(game.phase, seconds);
    if (cue && !disabled) void sounds.play(cue);
  }, [game.phase, game.roundId, seconds, disabled]);
}
