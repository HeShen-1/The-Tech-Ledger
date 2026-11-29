import test from "node:test";
import assert from "node:assert/strict";
import { formatAge } from "../lib/format.ts";

/**
 * Relative-age copy follows the edition (`formatHeat` already did). The
 * server renders these strings, so they are pinned here.
 */

const NOW = Date.parse("2026-11-29T12:00:00.000Z");
const minutesAgo = (minutes) => new Date(NOW - minutes * 60_000).toISOString();

test("the age unit follows the edition", () => {
  assert.equal(formatAge(minutesAgo(0), NOW, "en"), "just now");
  assert.equal(formatAge(minutesAgo(5), NOW, "en"), "5m ago");
  assert.equal(formatAge(minutesAgo(90), NOW, "en"), "1h ago");
  assert.equal(formatAge(minutesAgo(3 * 24 * 60), NOW, "en"), "3d ago");

  assert.equal(formatAge(minutesAgo(0), NOW, "zh"), "刚刚");
  assert.equal(formatAge(minutesAgo(5), NOW, "zh"), "5 分钟前");
  assert.equal(formatAge(minutesAgo(90), NOW, "zh"), "1 小时前");
  assert.equal(formatAge(minutesAgo(3 * 24 * 60), NOW, "zh"), "3 天前");
});

test("the default edition is Chinese and bad input stays honest", () => {
  assert.equal(formatAge(minutesAgo(5), NOW), "5 分钟前");
  assert.equal(formatAge("not-a-date", NOW, "en"), "—");
  assert.equal(formatAge("not-a-date", NOW, "zh"), "—");
});
