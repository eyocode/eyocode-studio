import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";

const base = "http://127.0.0.1:3419";
const post = (url) =>
  fetch(base + "/api/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
test("production link lifecycle with an isolated SQLite database", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "eyo-test-"));
  let child;
  async function stop() {
    if (child && child.exitCode === null && !child.signalCode) {
      const exit = once(child, "exit");
      child.kill();
      await exit;
    }
  }
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  async function start() {
    child = spawn(
      process.execPath,
      [
        "../../node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "3419",
      ],
      {
        cwd: "apps/web",
        stdio: "inherit",
        env: { ...process.env, EYOCODE_ORIGIN: "https://studio.eyocode.id", EYOCODE_DATA_DIR: dir },
      },
    );
    for (let i = 0; i < 80; i++) {
      await sleep(150);
      assert.equal(child.exitCode, null);
      if (
        await fetch(base + "/api/health")
          .then((r) => r.ok)
          .catch(() => false)
      )
        return;
    }
    assert.fail("No healthy test server");
  }
  assert.equal(
    await fetch(base).then(
      () => true,
      () => false,
    ),
    false,
    "Port 3419 already in use",
  );
  await start();
  for (const url of [
    "",
    "javascript:void(0)",
    "file:///",
    "https://user@example.com",
  ])
    assert.equal((await post(url)).status, 400);
  const url = "https://example.org/demo/?x=1#part";
  const { eyocode: id, resolverPath } = await (await post(url)).json();
  assert.match(id, /^EYO1-[A-Z0-9]{16}$/);
  assert.equal((await (await post(url)).json()).eyocode, id);
  const art = new Set();
  for (const g of ["phyllotaxis", "rose", "hypotrochoid", "fibonacci"]) {
    const r = await fetch(base + "/api/svg/" + id + "?geometry=" + g);
    assert.equal(r.status, 200);
    const s = await r.text();
    assert.ok(s.includes("<svg") && s.includes(g));
    assert.ok(s.includes(`https://eyocode.id/r/${id}`));
    art.add(s.slice(s.indexOf("</desc>") + 7));
  }
  assert.equal(art.size, 4);
  assert.equal(
    (await fetch(base + "/api/svg/" + id + "?bg=invalid")).status,
    400,
  );
  assert.equal((await fetch(base + "/api/render_debug/" + id)).status, 404);
  assert.equal((await fetch(base + "/r/missing")).status, 404);
  await stop();
  await start();
  const r = await fetch(base + resolverPath, { redirect: "manual" });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), url);
});
