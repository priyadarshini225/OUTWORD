import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import axe from "axe-core";
import express from "express";
import { createApp } from "../dist/server/app.js";

// Use the production bundles and real sockets. Only this local test controls the match clock.
let offset = 0;
const service = createApp(() => Date.now() + offset);
service.app.use(express.static("dist/client"));
service.server.listen(0, "127.0.0.1");
await once(service.server, "listening");
const url = "http://127.0.0.1:" + service.server.address().port + "/";
const errors = [];
const realClock = process.env.REALTIME_AUDIO === "1";
let browser;
function advance(seconds) {
  offset += seconds * 1000;
  service.game.tick();
}
async function profile(width) {
  const page = await browser.newPage({
    viewport: { width, height: 820 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  // Observe actual Web Audio decoding and scheduling without replacing playback.
  await page.addInitScript(() => {
    const files = new WeakMap();
    const arrayBuffer = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await arrayBuffer.call(this);
      if (this.url.includes("/sounds/"))
        files.set(bytes, this.url.split("/").pop().split(".")[0]);
      return bytes;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    const sources = new WeakMap();
    window.clips = [];
    window.decoded = [];
    AudioContext.prototype.decodeAudioData = async function (data) {
      const buffer = await decode.call(this, data);
      const cue = files.get(data);
      files.set(buffer, cue);
      window.decoded.push(cue);
      return buffer;
    };
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      const clip = {
        cue: files.get(this.buffer),
        at: args[0],
        duration: this.buffer.duration,
        stoppedAt: undefined,
      };
      sources.set(this, clip);
      window.clips.push(clip);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const clip = sources.get(this);
      if (clip) clip.stoppedAt = this.context.currentTime;
      return stop.apply(this, args);
    };
  });
  page.setDefaultTimeout(10000);
  return page;
}
async function check(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.getAnimations()].every(
      (a) =>
        a.effect?.getTiming().iterations === Infinity ||
        a.playState !== "running",
    ),
  );
  assert(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    name + " overflows",
  );
  await page.addScriptTag({ content: axe.source });
  const issues = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    return result.violations.map((issue) => [
      issue.id,
      issue.nodes.slice(0, 3).map((node) => node.target.join(" ")),
    ]);
  });
  if (issues.length) errors.push({ name, issues });
  if (process.env.CAPTURE === "1") {
    mkdirSync(".tmp/screens", { recursive: true });
    await page.screenshot({
      path: ".tmp/screens/" + name + ".png",
      fullPage: true,
    });
  }
  console.log(name, issues.length, "violations");
}
async function submit(page, word) {
  const field = page.getByLabel("Your word", { exact: true });
  await field.fill(word);
  await field.press("Enter");
}
async function wordFor(page) {
  const pattern = (await page.locator(".pattern").innerText())
    .toLowerCase()
    .replace(/\s/g, "");
  const match = new RegExp("^" + pattern.replaceAll("_", ".") + "$");
  return [...service.dictionary.words].find((w) => match.test(w));
}
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  const host = await profile(1280),
    guest = await profile(375),
    observer = await profile(320);
  await host.goto(url);
  await host.locator(".sound-toggle").waitFor();
  assert.deepEqual(await host.evaluate(() => window.clips), []);
  await host
    .getByRole("button", { name: "Mute sound effects", exact: true })
    .click();
  await host.reload();
  await host.getByRole("button", { name: "Unmute sound effects" }).waitFor();
  await host.getByRole("button", { name: "How to play" }).click();
  await host.keyboard.press("Escape");
  assert.deepEqual(await host.evaluate(() => window.clips), []);
  await host.locator(".sound-toggle").click();
  await host.waitForFunction(() => window.decoded.length === 13);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1280, 820],
  ]) {
    await host.setViewportSize({ width, height });
    await host.locator(".explore").click();
    await host.locator(".answer-options button").last().click();
    assert.equal(
      await host
        .locator(".demo-tiles b")
        .allTextContents()
        .then((v) => v.join("")),
      "MAZE",
    );
    await host.locator(".answer-options button").last().click();
    await host.locator(".game-footer").scrollIntoViewIfNeeded();
    assert(
      await host.evaluate(
        () =>
          window.scrollY > innerHeight &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (const link of ["scoring", "tournament", "learn", "top"]) {
      await host
        .locator('.game-footer a[href="#' + link + '"]')
        .last()
        .click();
      await host.waitForFunction(
        (id) =>
          Math.abs(document.getElementById(id).getBoundingClientRect().top) <
            2 ||
          (id !== "top" &&
            document.getElementById(id).getBoundingClientRect().top >= 0 &&
            document.getElementById(id).getBoundingClientRect().bottom <=
              innerHeight),
        link,
      );
    }
    await check(host, "landing-" + width);
  }
  await host.getByRole("button", { name: "How to play" }).click();
  await check(host, "guide");
  await host.keyboard.press("Escape");
  await host.getByText("Create Game").click();
  await host.getByLabel("Your name").fill("Jordan");
  await host.setViewportSize({ width: 1855, height: 757 });
  await check(host, "wide");
  assert((await host.locator(".setup").boundingBox()).width > 1100);
  await host.setViewportSize({ width: 980, height: 800 });
  await check(host, "compact");
  await host.locator("[name=capacity]").fill("101");
  assert.equal(
    await host.locator(".setup").evaluate((form) => form.checkValidity()),
    false,
  );
  await host.locator("[name=capacity]").fill("26");
  await host.getByText("Spectate", { exact: true }).click();
  await host.locator(".hard").click();
  await host.locator("[name=duration]").fill("83");
  await host.getByRole("button", { name: "Increase seconds" }).click();
  assert.equal(await host.locator("[name=duration]").inputValue(), "84");
  assert.equal(await host.locator(".preview li").count(), 4);
  await host.setViewportSize({ width: 320, height: 740 });
  await check(host, "setup-small");
  await host.setViewportSize({ width: 390, height: 844 });
  await check(host, "setup-phone");
  await host.getByText("Play", { exact: true }).click();
  await host.locator(".easy").click();
  await host.locator("[name=capacity]").fill("5");
  await host.locator("[type=range]").press("ArrowRight");
  assert.equal(await host.locator("[name=capacity]").inputValue(), "6");
  await host.setViewportSize({ width: 1280, height: 820 });
  await host.locator(".round-options button").first().click();
  await host.locator("[name=duration]").fill("60");
  await check(host, "create");
  await host.getByText("Create Room").click();
  const code = await host.locator(".digits").innerText();
  await guest.setViewportSize({ width: 1440, height: 850 });
  await guest.goto(url);
  await guest.getByRole("button", { name: "Join Game" }).click();
  const key = guest.getByLabel("Room code", { exact: true });
  await check(guest, "join-empty");
  await key.pressSequentially("abc23");
  assert.equal(await key.evaluate((input) => input.validity.tooShort), true);
  await key.press("4");
  await key.press("ArrowLeft");
  await key.press("Backspace");
  await key.press("5");
  assert.equal(await key.inputValue(), "abc254");
  await guest.getByLabel("Your name").fill("Charlie");
  await check(guest, "join-desktop");
  await key.fill("111111");
  await key.press("Enter");
  await guest
    .getByRole("alert")
    .filter({ hasText: "Enter a valid six-character room code." })
    .waitFor();
  await guest.getByRole("button", { name: "Dismiss" }).click();
  assert.equal(await guest.getByLabel("Your name").inputValue(), "Charlie");
  await key.fill("");
  await key.pressSequentially(code.toLowerCase());
  assert.equal(await key.evaluate((input) => input.scrollLeft), 0);
  await guest.setViewportSize({ width: 375, height: 812 });
  await check(guest, "join-375");
  await key.press("Enter");
  await guest.locator(".roster").waitFor();
  await observer.goto(url + "#join/" + code);
  await observer.getByLabel("Your name").fill("Jamie");
  assert.equal(await observer.getByLabel("Room code").inputValue(), code);
  for (const [width, height] of [
    [768, 1024],
    [320, 568],
    [390, 844],
    [1280, 720],
  ]) {
    await observer.setViewportSize({ width, height });
    await check(observer, "join-" + width);
  }
  await observer.getByText("Join Room").click();
  await observer.locator(".roster").waitFor();
  await check(host, "lobby");
  await host.getByText("Start Game").click();
  await host.locator(".intro").waitFor();
  await check(host, "group");
  if (!realClock) advance(5);
  const word = await wordFor(host);
  await submit(host, "a");
  await host.getByText("Check the word length.").waitFor();
  await submit(host, word);
  await host.locator(".chips span").waitFor();
  await submit(host, word);
  await host.getByText("Already submitted.").waitFor();
  assert.equal(await guest.locator(".chips span").count(), 0);
  await submit(guest, word);
  await guest.locator(".chips span").waitFor();
  await submit(guest, word);
  await guest.getByText("Already submitted.").waitFor();
  await guest.reload();
  await guest.locator(".chips span").waitFor();
  assert.equal(
    (await guest.locator(".chips span").innerText()).toLowerCase(),
    word,
  );
  await check(host, "game");
  await check(guest, "mobile");
  await observer.setViewportSize({ width: 320, height: 360 });
  await check(observer, "short");
  assert(
    await observer
      .locator(".guess input")
      .evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight),
  );
  await observer.setViewportSize({ width: 320, height: 740 });
  if (!realClock) advance(60);
  await host.locator(".stage-banner").waitFor({ timeout: 70000 });
  await check(host, "results");
  advance(15);
  await guest.locator(".guess").waitFor();
  assert.equal(await observer.locator(".guess").count(), 0);
  const tieWord = await wordFor(guest);
  await submit(guest, tieWord);
  await guest.locator(".chips span").waitFor();
  await check(observer, "spectator");
  await submit(host, tieWord);
  await host.locator(".chips span").waitFor();
  advance(30);
  await host.getByText("Tie-break results", { exact: true }).waitFor();
  await check(host, "tie");
  advance(15);
  await guest.locator(".champion").waitFor();
  await host.waitForFunction(() =>
    window.clips.some((c) => c.cue === "champion"),
  );
  const clips = await host.evaluate(() => window.clips);
  const played = (name) => clips.filter((c) => c.cue === name);
  const observed = new Set(
    [...clips, ...(await guest.evaluate(() => window.clips))].map((c) => c.cue),
  );
  for (const cue of [
    "click",
    "join",
    "start",
    "valid",
    "invalid",
    "duplicate",
    "time",
    "score",
    "qualify",
    "eliminate",
    "champion",
  ])
    assert(observed.has(cue), cue);
  assert.equal(played("join").length, 2);
  assert.equal(played("time").length, 2);
  assert.equal(played("champion").length, 1);
  if (realClock) {
    assert.equal(played("count").length, 3);
    assert.equal(played("tick").length, 10);
    const timing = clips.filter((c) =>
      ["tick", "count", "time", "score", "eliminate"].includes(c.cue),
    );
    for (let i = 1; i < timing.length; i++) {
      const previousEnd = Math.min(
        timing[i - 1].at + timing[i - 1].duration,
        timing[i - 1].stoppedAt ?? Infinity,
      );
      assert(
        timing[i].at >= previousEnd,
        "Audio overlap",
      );
    }
  }
  console.log("Sound cues verified", [...observed].join(", "));
  assert.equal(await guest.locator(".champion h2").innerText(), "Charlie");
  await check(guest, "champion");
  await host.getByText("Tournament", { exact: true }).click();
  await check(host, "overview");
  await host.keyboard.press("Escape");
  await host.getByText("Home", { exact: true }).click();
  await host.getByText("Create Game").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await service.io.close();
}
