const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const proxy = fs.readFileSync("src/proxy.ts", "utf8");

test("Netlify preview and branch deploys are read-only for application mutations", () => {
  assert.match(proxy, /READ_ONLY_DEPLOY_CONTEXTS\s*=\s*new Set\(\["deploy-preview",\s*"branch-deploy"\]\)/);
  assert.match(proxy, /SAFE_HTTP_METHODS\s*=\s*new Set\(\["GET",\s*"HEAD",\s*"OPTIONS"\]\)/);
  assert.match(proxy, /READ_ONLY_DEPLOY_CONTEXTS\.has\(deployContext\s*\?\?\s*""\)/);
  assert.match(proxy, /!SAFE_HTTP_METHODS\.has\(request\.method\)/);
  assert.match(proxy, /status:\s*405/);
  assert.match(proxy, /"Cache-Control":\s*"no-store"/);
  assert.match(proxy, /Allow:\s*"GET, HEAD, OPTIONS"/);
});

test("authentication remains reachable so a user can sign in to a read-only preview", () => {
  const authBypass = proxy.indexOf('pathname === "/api/auth"');
  const readOnlyGuard = proxy.indexOf("READ_ONLY_DEPLOY_CONTEXTS.has");
  assert.notEqual(authBypass, -1);
  assert.notEqual(readOnlyGuard, -1);
  assert.ok(authBypass < readOnlyGuard, "login endpoint must be exempt before the read-only guard");
});
