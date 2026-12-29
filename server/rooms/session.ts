import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { RequestHandler } from "express";

// Signing allows stateless bootstrap. Only a separate public participant ID leaves the server over Socket.IO.
export function sessions() {
  const key = randomBytes(32);
  const secure = process.env.COOKIE_SECURE === "true";
  const name = secure ? "__Host-outword" : "outword";
  const sign = (id: string) =>
    createHmac("sha256", key).update(id).digest("base64url");
  function identify(req: IncomingMessage) {
    const raw = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(name + "="))
      ?.slice(name.length + 1);
    if (!raw || !/^[-_\w]{43}\.[-_\w]{43}$/.test(raw)) return;
    const [id, signature] = raw.split(".");
    if (timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id))))
      return id;
  }
  const bootstrap: RequestHandler = (req, res) => {
    if (!identify(req)) {
      const id = randomBytes(32).toString("base64url");
      res.cookie(name, id + "." + sign(id), {
        httpOnly: true,
        sameSite: "strict",
        secure,
        path: "/",
      });
    }
    res.set("Cache-Control", "no-store").sendStatus(204);
  };
  return { identify, bootstrap };
}
export function allowedOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  return (
    origin === "https://" + host ||
    (process.env.COOKIE_SECURE !== "true" && origin === "http://" + host)
  );
}
