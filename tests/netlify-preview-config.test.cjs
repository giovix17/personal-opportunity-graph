const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const config = fs.readFileSync("netlify.toml", "utf8");
const guide = fs.readFileSync("docs/netlify-preview.md", "utf8");

test("Netlify uses the Next.js App Router build output and supported Node runtime", () => {
  assert.match(config, /command = "npm run build"/);
  assert.match(config, /publish = "\.next"/);
  assert.match(config, /NODE_VERSION = "22"/);
  assert.match(config, /NEXT_TELEMETRY_DISABLED = "1"/);
  assert.doesNotMatch(config, /@netlify\/plugin-nextjs/);
});

test("Netlify deploy previews have an explicit database isolation requirement", () => {
  assert.match(guide, /dedicated Neon branch\/database/i);
  assert.match(guide, /Do not reuse the production `DATABASE_URL`/);
  assert.match(guide, /unique `APP_SECRET`/);
  assert.match(guide, /Never point preview migrations at production/);
  assert.match(guide, /actual Netlify deploy URL and status/);
});
