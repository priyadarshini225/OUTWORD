import { createServer } from "vite";
import { createApp, listen } from "./app.js";
const { app, server } = createApp();
const vite = await createServer({
  server: {
    middlewareMode: true,
    hmr: { server },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/server/**",
        "**/.tmp/**",
      ],
    },
  },
});
app.use(vite.middlewares);
listen(server);
