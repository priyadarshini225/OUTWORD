import { cpSync } from "node:fs";
cpSync("server/data", "dist/server/data", { recursive: true });
cpSync(
  "node_modules/@fontsource-variable/space-grotesk/LICENSE",
  "dist/client/space-grotesk-license.txt",
);
cpSync(
  "node_modules/@fontsource/barlow-condensed/LICENSE",
  "dist/client/barlow-condensed-license.txt",
);
