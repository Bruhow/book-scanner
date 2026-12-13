"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildGraph, selectedCameras, photoSizes, run } = require("../workflow.js");

const instant = async () => {};

test("only event ports carry the sequence", () => {
  const { nodes, links } = buildGraph();
  assert.deepEqual(nodes.map(n => n.type), ["start", "lights", "delay", "camera"]);
  assert.deepEqual(links.map(l => [l.fromNode, l.fromPort, l.toNode, l.toPort]),
    [[1, "Trigger", 2, "Trigger"], [2, "Next", 3, "Trigger"], [3, "Next", 4, "Trigger"]]);
});

test("a complete run respects the chosen delay and captures both sides", async () => {
  const events = [], waits = [];
  const result = await run({ ms: 750, brightness: 72 }, {
    emit: e => events.push(e), sleep: async ms => waits.push(ms),
  });
  assert.deepEqual(events.map(e => e.type), ["start", "lights", "delay", "camera", "lightsOff"]);
  assert.equal(events[1].props.brightness, 72);
  assert.equal(waits[2], 750);
  assert.deepEqual(result.pages, [{ camera: 0, resolution: "9248x6944" }, { camera: 1, resolution: "9248x6944" }]);
});

test("an unavailable second camera leaves no partial pair and a retry can succeed", async () => {
  const events = [];
  const first = await run({ cameraTwoOffline: true }, { emit: e => events.push(e.type), sleep: instant });
  assert.deepEqual(first, { status: "unavailable", pages: [] });
  assert.deepEqual(events.slice(-2), ["unavailable", "lightsOff"]);
  const retry = await run({}, { sleep: instant });
  assert.equal(retry.pages.length, 2);
});

test("the left camera works independently and all formats keep their IDs", async () => {
  for (const resolution of Object.keys(photoSizes)) {
    const result = await run({ cameraTwoOffline: true, camera: "0", resolution }, { sleep: instant });
    assert.deepEqual(result.pages, [{ camera: 0, resolution }]);
  }
  assert.deepEqual(selectedCameras(1), [1]);
  assert.deepEqual(selectedCameras("both"), [0, 1]);
});

test("stopping during a delay prevents any later camera event", async () => {
  const controller = new AbortController();
  const events = [];
  const result = await run({}, {
    signal: controller.signal,
    emit: e => events.push(e.type),
    sleep: async ms => { if (ms === 1000) controller.abort(); },
  });
  assert.deepEqual(result, { status: "stopped", pages: [] });
  assert.deepEqual(events, ["start", "lights", "delay", "lightsOff"]);
});

test("cancellation interrupts the live timer", async () => {
  const controller = new AbortController();
  const promise = run({}, { signal: controller.signal });
  controller.abort();
  assert.equal((await promise).status, "stopped");
});

test("invalid settings are rejected before a cycle begins", () => {
  for (const bad of [{ brightness: 101 }, { ms: -1 }, { ms: NaN }, { camera: "3" }, { resolution: "unknown" }]) {
    assert.throws(() => buildGraph(bad), RangeError);
  }
});
