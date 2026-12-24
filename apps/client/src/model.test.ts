import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getIdeas,
  interactions,
  Metric,
  selectMetrics,
  summarize,
} from "./model";
const now = new Date().toISOString();
const fixture: Metric[] = [
  {
    id: "1",
    title: "Satu",
    platform: "instagram",
    format: "Reels",
    date: now,
    hour: 9,
    views: 1000,
    likes: 80,
    comments: 10,
    shares: 5,
    saves: 5,
  },
  {
    id: "2",
    title: "Dua",
    platform: "tiktok",
    format: "Video",
    date: now,
    hour: 18,
    views: 3000,
    likes: 100,
    comments: 30,
    shares: 40,
    saves: 30,
  },
  {
    id: "3",
    title: "Lama",
    platform: "instagram",
    format: "Foto",
    date: "2020-01-01T00:00:00Z",
    hour: 9,
    views: 500,
    likes: 20,
    comments: 0,
    shares: 0,
    saves: 0,
  },
];
test("filter platform dan periode mengubah populasi analytics", () => {
  assert.deepEqual(
    selectMetrics(fixture, "instagram", 7).map((m) => m.id),
    ["1"],
  );
  assert.equal(selectMetrics(fixture, "all", 30).length, 2);
});
test("engagement memakai seluruh interaksi dan total views sebagai denominator", () => {
  const stats = summarize(fixture.slice(0, 2));
  assert.equal(interactions(fixture[0]), 95);
  assert.equal(stats.views, 4000);
  assert.equal(stats.engagement, 265);
  assert.equal(stats.rate, 6.625);
  assert.equal(stats.top[0].id, "2");
  assert.equal(stats.groups[0].format, "Video");
});
test("rekomendasi hanya memakai populasi terfilter dan aman saat kosong", () => {
  assert.deepEqual(getIdeas([]), []);
  assert.equal(summarize([]).rate, null);
  const [idea] = getIdeas(selectMetrics(fixture, "instagram", 7));
  assert.equal(idea.platform, "instagram");
  assert.match(idea.reason, /Satu/);
});
test("metrik yang hilang tidak diubah menjadi nol atau dipakai untuk ranking", () => {
  const missing: Metric = {
    ...fixture[0],
    views: null,
    likes: null,
    comments: null,
    shares: null,
    saves: null,
  };
  assert.equal(interactions(missing), null);
  const stats = summarize([missing]);
  assert.equal(stats.viewsKnown, 0);
  assert.equal(stats.rate, null);
  assert.deepEqual(stats.top, []);
  assert.deepEqual(getIdeas([missing]), []);
  assert.equal(summarize([{ ...fixture[0], views: 0 }]).viewsKnown, 1);
});
