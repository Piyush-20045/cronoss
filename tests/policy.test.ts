import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { resolveTarget, TargetError } from "../src/lib/target";
import { seal, unseal } from "../src/lib/request-config";
import { jobSchema } from "../src/lib/jobs";

test("users can submit a public HTTPS endpoint without server configuration", async () => {
  const url = "https://api.example.test/health";
  const result = await resolveTarget(url, async () => ["93.184.216.34"]);
  assert.equal(result.address, "93.184.216.34");
  assert.equal(result.url.href, url);
});

test("only public DNS answers and credential-free HTTPS URLs are accepted", async () => {
  const url = "https://api.example.test/health";
  for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "168.63.129.16", "100.64.1.1", "::1"]) {
    await assert.rejects(resolveTarget(url, async () => ["93.184.216.34", ip]), TargetError);
  }
  for (const target of [url + "?key=a", "http://api.example.test/health", "https://user@api.example.test/health", "https://127.0.0.1", "https://example.test:9999/"]) {
    await assert.rejects(resolveTarget(target, async () => ["93.184.216.34"]), TargetError);
  }
});

test("request configuration is encrypted, randomized and authenticated", () => {
  process.env.CRONOSS_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  const config = { headers: { authorization: "example" }, body: "some content" };
  const value = seal(config)!;
  assert.ok(!value.includes("example"));
  assert.notEqual(seal(config), value);
  assert.deepEqual(unseal(value), config);
  process.env.CRONOSS_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  assert.throws(() => unseal(value));
});

test("request input cannot choose its owner or override routing headers", () => {
  const input = { name: "Ping", url: "https://example.test/", method: "GET", intervalSeconds: 60, timeoutSeconds: 10, retryCount: 1 };
  assert.ok(jobSchema.safeParse(input).success);
  for (const changes of [{ headers: { host: "other" } }, { ownerId: "another-user" }, { intervalSeconds: 0 }]) {
    assert.ok(!jobSchema.safeParse({ ...input, ...changes }).success);
  }
});
