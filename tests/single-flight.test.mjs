import test from "node:test";
import assert from "node:assert/strict";
import { createSingleFlight } from "../lib/single-flight.ts";

/**
 * The in-flight gate: concurrent cold-cache requests share one build, and a
 * settled build (fulfilled or rejected) frees the slot for the next request.
 */

test("concurrent cold builds share one flight", async () => {
  const flight = createSingleFlight();
  let builds = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const build = async () => {
    builds += 1;
    await gate;
    return "value";
  };

  const first = flight(build);
  const second = flight(build);
  assert.equal(first, second, "the same promise must be returned");
  release();
  assert.equal(await first, "value");
  assert.equal(await second, "value");
  assert.equal(builds, 1);
});

test("a settled flight frees the slot for the next request", async () => {
  const flight = createSingleFlight();
  assert.equal(await flight(async () => "first"), "first");
  assert.equal(await flight(async () => "second"), "second");
});

test("a rejected flight clears so the next request can retry", async () => {
  const flight = createSingleFlight();
  await assert.rejects(
    flight(async () => {
      throw new Error("upstream down");
    }),
    /upstream down/,
  );
  assert.equal(await flight(async () => "recovered"), "recovered");
});
