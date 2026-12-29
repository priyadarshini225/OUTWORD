// Loaded by the local load runner only. No diagnostics endpoint is exposed.
import { monitorEventLoopDelay } from "node:perf_hooks";
const loop = monitorEventLoopDelay({ resolution: 10 });
loop.enable();
setInterval(() => {
  process.send?.({
    rss: process.memoryUsage().rss,
    loop: loop.percentile(99) / 1e6,
  });
}, 500).unref();
