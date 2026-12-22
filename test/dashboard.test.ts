import assert from "node:assert/strict";
import { request } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { startDashboard } from "../src/dashboard.ts";
import { makeRepo, tempDir } from "./helpers.ts";
import { fakeModels, makeNight, startWorld } from "./world.ts";

test("the dashboard shows a night, only to this computer and only what belongs to it", async (t) => {
  const root = tempDir(t);
  const { baseUrl } = await startWorld(t);
  const runDir = join(root, "run");
  const report = () =>
    JSON.stringify({ headline: "</script><b>hi", best_catch: "None", went_wrong: "Nothing" });
  const models = fakeModels({ report });
  const { url, server } = await startDashboard(runDir, 0);
  t.after(() => server.close());
  assert.equal((await fetch(url)).status, 503);

  const state = await makeNight({ baseUrl, runDir, origin: makeRepo(root), models }).work();
  const page = await fetch(url);
  const html = await page.text();
  assert.match(page.headers.get("content-security-policy") ?? "", /default-src 'none'/);
  assert.ok(!html.includes("</script><b>"));

  const night = (await (await fetch(`${url}api/night`)).json()) as { state: unknown };
  assert.deepEqual(night.state, state);

  const status = async (path: string) => (await fetch(url + path)).status;
  const id = state.jobs[1]?.id;
  assert.equal(await status(`api/reasoning?job=${id}&try=1`), 200);
  assert.equal(await status(`api/reasoning?job=${id}&try=2`), 404);
  assert.equal(await status("api/reasoning?job=..%2F..&try=1"), 404);
  assert.equal(await status("state.json"), 404);
  assert.equal((await fetch(url, { method: "POST" })).status, 405);

  const other = await new Promise((resolve) => {
    request(url, { headers: { host: "evil.example:80" } }, (answer) => {
      answer.resume();
      resolve(answer.statusCode);
    }).end();
  });
  assert.equal(other, 403);
});
