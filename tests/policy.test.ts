import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { allowedTarget } from "../src/lib/target";
import { seal, unseal } from "../src/lib/request-config";
import { jobSchema } from "../src/lib/jobs";

test("endpoints must match a configured HTTPS path exactly", () => {
  const url = "https://api.example.test/health";
  assert.equal(allowedTarget(url, `https://example.test, ${url}`), true);
  for (const target of [url + "/admin", url + "?key=a", "http://api.example.test/health", "https://user@api.example.test/health"]) {
    assert.equal(allowedTarget(target, url), false);
  }
  assert.equal(allowedTarget(url, ""), false);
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
