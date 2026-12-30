const cues = [
  "click",
  "join",
  "start",
  "count",
  "tick",
  "valid",
  "invalid",
  "duplicate",
  "time",
  "score",
  "qualify",
  "eliminate",
  "champion",
] as const;
export type Cue = (typeof cues)[number];
const preference = "outword.muted";

function readMuted() {
  try {
    return localStorage.getItem(preference) === "true";
  } catch {
    return false;
  }
}

// One context for the lifetime of the page. Audio failures must never block play.
class GameAudio {
  muted = readMuted();
  private context?: AudioContext;
  private files = new Map<Cue, Promise<ArrayBuffer | undefined>>();
  private buffers = new Map<Cue, Promise<AudioBuffer | undefined>>();
  private sources = new Set<AudioBufferSourceNode>();
  private epoch = 0;
  private timer?: AudioBufferSourceNode;

  preload() {
    if (this.files.size) return;
    for (const name of cues) {
      this.files.set(
        name,
        fetch("/sounds/" + name + ".wav")
          .then((r) => (r.ok ? r.arrayBuffer() : undefined))
          .catch(() => undefined),
      );
    }
  }

  unlock() {
    if (this.muted || !window.AudioContext) return;
    try {
      if (!this.context) {
        this.preload();
        const context = (this.context = new AudioContext());
        for (const [cue, data] of this.files) {
          this.buffers.set(
            cue,
            data
              .then((bytes) =>
                bytes ? context.decodeAudioData(bytes) : undefined,
              )
              .catch(() => undefined),
          );
        }
      }
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
    } catch {
      /* Audio may be unavailable on restricted devices. */
    }
  }

  setMuted(value: boolean) {
    this.muted = value;
    if (value) this.stop();
    else this.unlock();
    try {
      localStorage.setItem(preference, String(value));
    } catch {
      /* Session-only preference. */
    }
  }

  stop() {
    this.epoch++;
    for (const source of this.sources) source.stop();
    this.sources.clear();
    this.timer = undefined;
  }

  async play(...sequence: Cue[]) {
    const context = this.context;
    if (!context || this.muted || document.hidden) return;
    const epoch = this.epoch;
    const requested = performance.now();
    const clips = await Promise.all(sequence.map((c) => this.buffers.get(c)));
    if (
      epoch !== this.epoch ||
      document.hidden ||
      context.state !== "running" ||
      performance.now() - requested > 250
    )
      return;
    let when = context.currentTime;
    for (const [index, buffer] of clips.entries()) {
      if (!buffer) continue;
      const name = sequence[index];
      const clock = name === "tick" || name === "count";
      if (clock || name === "time") this.timer?.stop();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      this.sources.add(source);
      if (clock) this.timer = source;
      source.onended = () => {
        this.sources.delete(source);
        if (this.timer === source) this.timer = undefined;
        source.disconnect();
      };
      source.start(when);
      when += buffer.duration + 0.07;
    }
  }
}
export const sounds = new GameAudio();
