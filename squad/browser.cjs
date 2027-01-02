"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  http = require("node:http"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const pub = path.resolve(__dirname, "../dist/squad/index.html"),
  out = path.resolve(__dirname, "../.private/screens");
const personal = path.resolve(__dirname, "../.private/GF2Sim-개인용.html"),
  snap = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const read = (p) => fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
const html = read(pub),
  raw = JSON.parse(read(snap));
for (const g of raw.growth_data) assert(!html.includes(g.instance_id));
assert(!html.includes(raw.captured_at));
const server = http.createServer((req, res) => {
  if (req.url !== "/GF2Sim/") {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html;charset=UTF-8" });
  res.end(html);
});
async function run(browser, url, mobile, local) {
  const urls = [url, pathToFileURL(pub).href];
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    acceptDownloads: true,
  });
  const errors = [],
    external = [];
  let workers = 0;
  const $ = (s) => page.locator(s),
    shot = async (n) => {
      console.log(
        n,
        "overflow",
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      );
      await page.screenshot({ path: path.join(out, n + ".png"), fullPage: true });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    };
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => {
    console.error(e.message, e.stack?.slice(0, 300));
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log("browser:", m.text().slice(0, 200));
  });
  page.on("worker", () => workers++);
  page.on("request", (r) => {
    if (!r.url().startsWith("blob:") && !urls.includes(r.url())) external.push(r.method());
  });
  await page.route("**/*", (r) =>
    urls.includes(r.request().url()) || r.request().url().startsWith("blob:") ? r.continue() : r.abort(),
  );
  const click = (s) => $(s).click();
  const calc = async () => {
    await click("#calculate");
    await $("#results:not([hidden]),#error:not([hidden])").first().waitFor({ timeout: 30000 });
    if (await $("#error").isVisible()) throw Error(await $("#error").innerText());
  };
  const save = async (sel) => {
    const [download] = await Promise.all([page.waitForEvent("download"), click(sel)]);
    return read(await download.path());
  };
  const file = async (sel, text) =>
    $(sel).setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(text) });
  const key = mobile ? "mobile" : "desktop";
  try {
    await page.goto(url);
    if (!local) {
      await shot("gate-" + key);
      await click("#manual");
      await $("#find").fill("클루카이");
      await click(".entry");
      await $("#fort").fill("6");
      page.once("dialog", (d) => d.dismiss());
      await click('[data-tab="weapons"]');
      assert.equal(await $("#fort").inputValue(), "6");
      await $("#remold").fill("60");
      await click("#apply");
      await click('[data-tab="team"]');
      await $("#d0").selectOption("1052");
      await calc();
      assert(await $("#warnings").isVisible());
      await click("#edit");
      await click('[data-tab="weapons"]');
      await click("#newItem");
      await $("#tpl").selectOption(String(raw.weapons.find((x) => x.name === "스킬라").template_id));
      await $("#qty").fill("2");
      await $("#weaponLevel").fill("60");
      await click("#apply");
      assert.equal(await $(".entry").count(), 2);
      await click("#duplicate");
      assert.equal(await $(".entry").count(), 3);
      await click("#undo");
      await click('[data-tab="team"]');
      await $("#w0").selectOption("800000000");
      await click('[data-tab="weapons"]');
      await click('[data-id="800000000"]');
      page.once("dialog", (d) => d.accept());
      await click("#deleteItem");
      await click('[data-tab="team"]');
      assert.equal(await $("#w0").inputValue(), "0");
      await click('[data-tab="attachments"]');
      await click("#undo");
      await click('[data-tab="team"]');
      assert.equal(await $("#w0").inputValue(), "800000000");
      await click('[data-tab="attachments"]');
      await click("#newItem");
      await $("#prop0").selectOption("PowPercent");
      await $("#value0").fill("8.5");
      await $("#prop1").selectOption("PowPercent");
      await $("#value1").fill("10");
      await click("#apply");
      assert((await $("#formError").innerText()).includes("중복"));
      await $("#prop1").selectOption("Pow");
      await click("#apply");
      assert.equal(await $(".entry").count(), 1);
      await click('[data-tab="growth_data"]');
      await click("#newItem");
      await $("#first").selectOption("14002");
      await $("#second").selectOption("24003");
      await $("#third").selectOption("24011");
      await $("#qty").fill("3");
      await click("#apply");
      assert.equal(await $(".entry").count(), 3);
      await shot("growth-mobile");
      await click('[data-tab="keys"]');
      await shot("keys-mobile");
      await $("#find").fill("클루카이");
      await $("#copies").selectOption("3");
      await click(".effectBox summary");
      await click("#effectAdd");
      await $(".effectRow input").last().fill("3.5");
      await click("#apply");
      const exported = await save("#backup"),
        snapshot = JSON.parse(exported);
      assert.equal(snapshot.common.records.find((x) => x.doll_id === 1052).effects.at(-1).value, 3.5);
      assert.equal(snapshot.inventory.growth_data.length, 3);
      assert.equal(snapshot.inventory.growth_data[0].options[1].level, 2);
      assert.equal(snapshot.inventory.attachments[0].options[0].raw_value, 85);
      await page.reload();
      await file("#inventoryFile", exported);
      await $("#editor").waitFor();
      assert.deepEqual(JSON.parse(await save("#backup")), snapshot);
      await $("#d0").selectOption("1052");
      await $("#includeKeys").check();
      await calc();
      const r = JSON.parse(await save("#exportJson")).results[0];
      assert.equal(r.common.length, 1);
      assert.equal(r.parts.filter(Boolean).length, 1);
      assert.equal(r.weapon.name, "스킬라");
      assert(r.remolding.ids.filter(Boolean).length > 0);
      await page.reload();
      const bad = structuredClone(raw);
      bad.growth_data[1].instance_id = bad.growth_data[0].instance_id;
      await file("#inventoryFile", JSON.stringify(bad));
      await $("#error").filter({ hasText: "중복" }).waitFor();
      await click("#demo");
      await $("#editor").waitFor();
      await calc();
      await shot("demo-" + key);
      await $("#inventoryFile").setInputFiles(snap);
      await $("#origin").filter({ hasText: "내 보유 목록" }).waitFor({ state: "attached" });
      await shot("empty-" + key);
      await $("#query").fill("ots14");
      assert.equal(await $("[data-join]").count(), 1);
      await click('[data-join="1074"]');
      await $("#query").fill("");
      await click("#clear");
    } else {
      await $("#editor").waitFor();
      await shot("start-" + key);
      const presetCount = await $("[data-preset]").count();
      if (presetCount) {
        await click(`[data-preset="${presetCount - 1}"]`);
        assert.notEqual(await $("#d0").inputValue(), "0");
        await click('[data-preset="0"]');
      } else {
        for (const [i, id] of [1017, 1008, 1009, 1001].entries()) await $("#d" + i).selectOption(String(id));
      }
      await calc();
      await shot("first-" + key);
      const first = JSON.parse(await save("#exportJson"));
      await click("#edit");
      await click('[data-tab="dolls"]');
      await shot("dolls-desktop");
      await click('[data-tab="weapons"]');
      await shot("weapons-desktop");
      await click('[data-tab="growth_data"]');
      await shot("growth-desktop");
      await click('[data-tab="attachments"]');
      await shot("parts-desktop");
      await click('[data-tab="keys"]');
      await shot("keys-desktop");
      page.once("dialog", (d) => d.accept());
      await click("#keyPreset");
      assert.equal(await $('[data-tab="keys"] span').innerText(), "66");
      await click("#undo");
      assert.equal(await $('[data-tab="keys"] span').innerText(), "0");
      const fixture = path.resolve(__dirname, "../data/keys.json");
      if (fs.existsSync(fixture)) await $("#commonFile").setInputFiles(fixture);
      else
        await file(
          "#commonFile",
          JSON.stringify({ records: raw.dolls.map((d) => ({ doll_id: d.doll_id, copies: 1 })) }),
        );
      await $("#dirty").filter({ hasText: "변경" }).waitFor();
      const keys = JSON.parse(await save("#keySave"));
      const all = new Set(keys.records.flatMap((k) => k.instances.map((x) => x.id)));
      assert(all.size >= 18);
      await click('[data-tab="team"]');
      await $("#includeKeys").check();
      await calc();
      const withKeys = JSON.parse(await save("#exportJson"));
      const applied = withKeys.results.flatMap((r) => r.common.map((k) => k.uid));
      assert(applied.length >= 9);
      assert.equal(new Set(applied).size, applied.length);
      assert(applied.every((x) => all.has(x)));
      assert(
        withKeys.results.every(
          (r) => r.common.length <= 3 && new Set(r.common.map((k) => k.skill_id)).size === r.common.length,
        ),
      );
      assert.deepEqual(
        withKeys.results.map(({ common, ...r }) => r),
        first.results,
      );
      assert((await save("#export")).includes(applied[0]));
      assert(await $(".keyResults").isVisible());
      await shot("assigned-desktop");
      await click("#edit");
      await $("#includeKeys").uncheck();
      await save("#backup");
    }
    assert.equal(await $("[data-join]").count(), 63);
    if (await $("#clear").isEnabled()) await click("#clear");
    const ids = mobile ? [1009, 1026, 1036, 1043, 1063, 1064] : [1052, 1051, 1078, 1025, 1074, 1042];
    for (const [i, id] of ids.entries()) await $("#d" + i).selectOption(String(id));
    assert.equal(await $("#d0 option[value='" + ids[1] + "']").count(), 0);
    const preset = await save("#saveTeam");
    assert.equal(JSON.parse(preset).team.length, 6);
    assert.equal(await $("#incoming, #cleanse, #breakValue").count(), 0);
    const migrated = JSON.parse(preset);
    Object.assign(migrated.boss, { incoming: 25, cleanse: 100, breakValue: 100 });
    await click("#calculate");
    await click("#cancel");
    assert.equal(await $("#calculate").isEnabled(), true);
    await calc();
    const auto = JSON.parse(await save("#exportJson"));
    assert.equal(auto.results.length, 6);
    assert(auto.conditions.includes("파티 피해만 비교"));
    for (const key of ["incoming", "cleanse", "breakValue"]) assert(!Object.hasOwn(auto.boss,key));
    assert(auto.results.every((r) => !r.fixed));
    await click("#edit");
    await click("#clear");
    await file("#partyFile", JSON.stringify(migrated));
    await $("#size").filter({ hasText: "6 / 6" }).waitFor();
    assert.deepEqual(JSON.parse(await save("#saveTeam")).boss,auto.boss);
    for (const i of [1, 3, 5]) {
      const id = String(auto.results[(i + 1) % 6].weapon.instance_id);
      await $("#w" + i).selectOption(id);
      assert.equal(await $("#w0 option[value='" + id + "']").count(), 0);
    }
    await shot("mix-" + key);
    if (!mobile) {
      for (const width of [768, 921, 1024, 1366]) {
        await page.setViewportSize({ width, height: 768 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        if (width === 1366) await shot("laptop");
      }
    }
    const before = workers;
    await calc();
    assert.equal(workers, before + 1);
    await shot("results-" + key);
    const mixed = JSON.parse(await save("#exportJson"));
    assert.deepEqual(
      mixed.results.map((r) => r.remolding),
      auto.results.map((r) => r.remolding),
    );
    assert.equal(mixed.results.filter((r) => r.fixed).length, 3);
    const count = (a, n) => {
      assert.equal(a.length, n);
      assert.equal(new Set(a).size, n);
    };
    count(
      mixed.results.map((r) => r.weapon.instance_id),
      6,
    );
    count(
      mixed.results
        .flatMap((r) => r.parts)
        .filter(Boolean)
        .map((p) => p.instance_id),
      mobile ? 21 : 24,
    );
    count(
      mixed.results.flatMap((r) => r.remolding.ids),
      36,
    );
    for (const [i, r] of mixed.results.entries())
      if (r.fixed) assert.equal(r.weapon.instance_id, mixed.team[i].weapon);
    assert.equal(await $("#warnings").isVisible(), mobile);
    await click("#next");
    assert.equal(await $('[data-detail="1"]').getAttribute("aria-pressed"), "true");
    await click('[data-detail="5"]');
    await $("#showIds").check();
    assert.equal(await $("#focus .piece").count(), 10);
    assert((await save("#export")).includes(mixed.results[5].remolding.ids[3]));
    await click("#edit");
    await file("#partyFile", JSON.stringify(mixed));
    for (const i of [0, 2, 4]) await $("#w" + i).selectOption(String(mixed.results[i].weapon.instance_id));
    await calc();
    const fixed = JSON.parse(await save("#exportJson"));
    assert(
      fixed.results.every((r, i) => r.fixed && r.weapon.instance_id === mixed.results[i].weapon.instance_id),
    );
    assert.deepEqual(
      fixed.results.map((r) => r.remolding),
      auto.results.map((r) => r.remolding),
    );
    await click("#edit");
    await $("#d4").selectOption("1047");
    assert.equal(await $("#w4").inputValue(), "0");
    await page.setViewportSize({ width: 320, height: 720 });
    await shot("narrow-" + key);
    if (!local) {
      await page.reload();
      assert(await $("#start").isVisible());
    } else {
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto(pathToFileURL(pub).href);
      await shot("gate-desktop");
      await click("#demo");
      await calc();
      await click("#edit");
      await $("#inventoryFile").setInputFiles(snap);
      await $("#origin").filter({ hasText: "내 보유 목록" }).waitFor({ state: "attached" });
      await $("#d0").selectOption("1075");
      const sybil = raw.weapons.find((x) => x.name === "시빌");
      await $("#w0").selectOption(String(sybil.instance_id));
      await calc();
      const solo = JSON.parse(await save("#exportJson"));
      assert.equal(solo.results[0].weapon.instance_id, sybil.instance_id);
      assert.equal(solo.results[0].weapon.level, sybil.level);
      assert.equal(solo.results[0].parts.filter(Boolean).length, 4);
      assert.equal(solo.results[0].remolding.ids.filter(Boolean).length, 6);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log("PASS", key, "workers", workers);
  } catch (e) {
    console.error(await $("#error").textContent());
    await shot("failure-" + key);
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  await new Promise((f) => server.listen(0, "127.0.0.1", f));
  let browser;
  try {
    browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      headless: true,
    });
    await run(browser, pathToFileURL(personal).href, false, true);
    await run(browser, "http://127.0.0.1:" + server.address().port + "/GF2Sim/", true, false);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
