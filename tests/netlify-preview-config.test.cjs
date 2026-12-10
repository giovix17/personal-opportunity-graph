const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const config = fs.readFileSync("netlify.toml", "utf8");
const guide = fs.readFileSync("docs/netlify-preview.md", "utf8");
const nextConfig = fs.readFileSync("next.config.js", "utf8");
const proxy = fs.readFileSync("src/proxy.ts", "utf8");

test("Netlify uses the Next.js App Router build output and supported Node runtime", () => {
  assert.match(config, /command = "npm run build"/);
  assert.match(config, /publish = "\.next"/);
  assert.match(config, /NODE_VERSION = "22"/);
  assert.match(config, /NEXT_TELEMETRY_DISABLED = "1"/);
  assert.doesNotMatch(config, /@netlify\/plugin-nextjs/);
});

test("Netlify deploy context is embedded for server-side preview safeguards", () => {
  assert.match(nextConfig, /PIS_DEPLOY_CONTEXT:\s*process\.env\.CONTEXT\s*\?\?\s*"local"/);
  assert.match(proxy, /READ_ONLY_DEPLOY_CONTEXTS\s*=\s*new Set\(\["deploy-preview",\s*"branch-deploy"\]\)/);
  assert.match(proxy, /READ_ONLY_DEPLOY_CONTEXTS\.has\(deployContext\s*\?\?\s*""\)/);
  assert.match(proxy, /!SAFE_HTTP_METHODS\.has\(request\.method\)/);
  assert.match(proxy, /status:\s*405/);
});

test("single-Neon preview policy prohibits application writes and production migrations", () => {
  assert.match(guide, /A second Neon database is not required/i);
  assert.match(guide, /read-only guard/i);
  assert.match(guide, /HMAC-hashed authentication-attempt metadata/i);
  assert.match(guide, /Never run `prisma migrate deploy`/);
  assert.match(guide, /Do not use a preview to test write flows against the only Neon database/);
  assert.match(guide, /actual Netlify deploy URL and status/);
});
