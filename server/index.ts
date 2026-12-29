import express from "express";
import { fileURLToPath } from "node:url";
import { createApp, listen } from "./app.js";
const { app, server } = createApp();
// The production UI uses local fonts, scripts and QR rendering. Motion sets inline styles.
app.use((_req,res,next)=>{
  res.set({
    'Content-Security-Policy':"default-src 'self'; connect-src 'self' wss:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
  })
  next()
})
app.use(express.static(fileURLToPath(new URL("../client/", import.meta.url))));
listen(server);
