#!/usr/bin/env node
/**
 * PAA unconditional ingest checks (PA1–PA3).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeFanoutItems } from "./normalize-fanout.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const examplesDir = path.join(__dirname, "..", "examples");

function loadJson(name) {
  return JSON.parse(readFileSync(path.join(examplesDir, name), "utf8"));
}

  const paaFixture = loadJson("paa-low-overlap.fixture.json");
  const mergedFixture = loadJson("merged-keywords.fixture.json");
  const healthFixture = loadJson("health-paa-demote.fixture.json");
  const mixedFreeItems = loadJson("mixed-serp-free-modifier.items.json");
  const seed = paaFixture.seed ?? "team chat software";

  async function runChecks() {
  const paaNormalized = await normalizeFanoutItems(paaFixture.items, seed);
  const mergedNormalized = await normalizeFanoutItems(mergedFixture.items, "wordpress plugin marketing");
  const healthNormalized = await normalizeFanoutItems(
    healthFixture.items,
    healthFixture.seed,
    healthFixture.intent_lane,
    healthFixture.intent_split
  );
  const mixedFreeNormalized = await normalizeFanoutItems(
    mixedFreeItems.items,
    mixedFreeItems.seed,
    mixedFreeItems.intent_lane,
    mixedFreeItems.intent_split
  );

  const byKw = (rows) => new Map(rows.map((row) => [row.keyword.toLowerCase(), row]));

  const paaMap = byKw(paaNormalized);

  const checks = [
    {
      id: "PA1",
      pass: () => {
        const a = paaMap.get("what is the difference between producta and productb?");
        const b = paaMap.get("how much does the starter plan cost?");
        return (
          a?.dimension === "question" &&
          a.sources?.includes("serp_paa") &&
          b?.dimension === "question" &&
          b.sources?.includes("serp_paa")
        );
      },
      detail: "low-overlap PAAs survive normalize"
    },
    {
      id: "PA2",
      pass: () => !paaMap.has("is team chat software outdated in 2026"),
      detail: "platform-meta PAA still rejected"
    },
    {
      id: "PA3",
      pass: () => !byKw(mergedNormalized).has("mailpoet"),
      detail: "zero-overlap brand still excluded on merged-keywords fixture"
    },
    {
      id: "PA7",
      pass: () => {
        const healthMap = new Map(healthNormalized.map((row) => [row.keyword.toLowerCase(), row]));
        return (
          !healthMap.has(healthFixture.expected.rejected_keywords[0].toLowerCase()) &&
          healthMap.has(healthFixture.expected.accepted_paa[0].toLowerCase())
        );
      },
      detail: "health-adjacent PAA rejected at normalize gate for recipe lane"
    },
    {
      id: "PA8",
      pass: () => {
        const freeRow = mixedFreeNormalized.find((row) =>
          row.keyword.toLowerCase().includes("free")
        );
        return freeRow?.relevance_tier === mixedFreeItems.expected.free_row_tier;
      },
      detail: "commercial free modifier is facet_drift on mixed SERP"
    },
    {
      id: "PA9",
      pass: async () => {
        const items = [
          { keyword: "Is WordPress still worth it in 2026?", search_volume: 0, source: "serp_paa" },
          { keyword: "What is the best free plugin for WordPress?", search_volume: 0, source: "serp_paa" },
          { keyword: "What is the best backup plugin for WordPress?", search_volume: 0, source: "serp_paa" },
          { keyword: "wps hide login plugin for wordpress", search_volume: 210, source: "ideas" },
          { keyword: "best backup plugin wordpress", search_volume: 140, source: "related" }
        ];
        const out = await normalizeFanoutItems(items, "backup plugin wordpress", "tool_discovery", "mixed");
        const keys = new Set(out.map((r) => r.keyword.toLowerCase()));
        return (
          !keys.has("is wordpress still worth it in 2026?") &&
          !keys.has("what is the best free plugin for wordpress?") &&
          !keys.has("wps hide login plugin for wordpress") &&
          keys.has("what is the best backup plugin for wordpress?") &&
          keys.has("best backup plugin wordpress")
        );
      },
      detail: "generic-head-only PAAs and ideas rejected on 3-token topic+platform seed"
    },
    {
      id: "PA10",
      pass: async () => {
        const items = [];
        for (let i = 0; i < 20; i += 1) {
          items.push({ keyword: `backup plugin wordpress v${i}`, search_volume: 100 - i, source: "related" });
        }
        items.push({ keyword: "best backup plugin wordpress", search_volume: 500, source: "related" });
        items.push({ keyword: "wordpress best backup plugin", search_volume: 490, source: "related" });
        items.push({ keyword: "best wordpress backup plugins", search_volume: 480, source: "related" });
        for (let j = 0; j < 15; j += 1) {
          items.push({ keyword: `backup plugin wordpress feature${j}`, search_volume: 60 - j, source: "related" });
        }
        const out = await normalizeFanoutItems(items, "backup plugin wordpress", "tool_discovery", "single");
        const bestClusterRows = out.filter((r) => r.intent_cluster_id === "seed_adjacent:best");
        return out.length === 30 && bestClusterRows.length === 1;
      },
      detail: "clusters collapse before 30-row cap so word-order variants do not eat budget"
    }
  ];

  let failed = 0;
  for (const check of checks) {
    const pass = await Promise.resolve(check.pass());
    console.log(`${pass ? "PASS" : "FAIL"} ${check.id}: ${check.detail}`);
    if (!pass) {
      failed += 1;
    }
  }

  if (failed > 0) {
    process.exit(1);
  }

  console.log("\nAll PA1–PA8 PAA gate checks passed.");
}

runChecks().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
