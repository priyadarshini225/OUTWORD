import express from "express";
import { fileURLToPath } from "node:url";
import { createApp, listen } from "./app.js";
const { app, server } = createApp();
app.use(express.static(fileURLToPath(new URL("../client/", import.meta.url))));
listen(server);
