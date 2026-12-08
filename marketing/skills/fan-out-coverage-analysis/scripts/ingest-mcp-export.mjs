#!/usr/bin/env node
/**
 * Flatten raw DataForSEO MCP JSON exports into merge / intent shapes.
 *
 * Usage:
 *   node scripts/ingest-mcp-export.mjs \
 *     --serp raw-serp.json \
 *     --labs related-raw.json:related \
 *     --labs suggestions-raw.json:suggestions \
 *     -o merged.json \
 *     --intent-out intents.json
 *
 * Labs --labs arg format: path or path:source (source = related | suggestions | ideas)
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { mergeExpansionItems } from "./merge-expansion-input.mjs";

function parseArgs(argv) {
  const opts = {
    serp: null,
    labs: [],
    intent: null,
    output: null,
    intentOut: null
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--serp") {
      opts.serp = argv[++i] ?? null;
    } else if (arg === "--labs") {
      opts.labs.push(argv[++i] ?? "");
    } else if (arg === "--intent") {
      opts.intent = argv[++i] ?? null;
    } else if (arg === "-o" || arg === "--output") {
      opts.output = argv[++i] ?? null;
    } else if (arg === "--intent-out") {
      opts.intentOut = argv[++i] ?? null;
    }
  }

  return opts;
}

function loadJson(filePath) {
  return JSON.parse(readFileSync(path.resolve(filePath), "utf8"));
}

function extractTaskItems(data) {
  if (Array.isArray(data?.tasks?.[0]?.result?.[0]?.items)) {
    return data.tasks[0].result[0].items;
  }
  if (Array.isArray(data?.result?.[0]?.items)) {
    return data.result[0].items;
  }
  if (Array.isArray(data?.items)) {
    return data.items;
  }
  return [];
}

function readQuestion(value) {
  if (!value) {
    return "";
  }
  if (typeof value === "string") {
    return value.trim();
  }
  return String(
    value.title ??
      value.question ??
      value.people_also_ask_element?.title ??
      value.text ??
      ""
  ).trim();
}

/**
 * Fail fast when a raw SERP export is broken (Google redirect wrappers, all google.com
 * domains, or empty organic results with no fan-out blocks).
 * @param {unknown} data
 */
export function validateSerpHealth(data) {
  if (!data || typeof data !== "object") {
    return;
  }
  if (data.people_also_ask || data.related_searches) {
    return;
  }
  const items = extractTaskItems(data);
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Unusable SERP export: items array is empty.");
  }

  const organic = items.filter((item) => item?.type === "organic");
  const hasFanout = items.some(
    (item) => item?.type === "people_also_ask" || item?.type === "related_searches"
  );

  if (organic.length === 0 && !hasFanout) {
    throw new Error("Unusable SERP export: no organic results or fan-out blocks found.");
  }

  if (organic.length > 0) {
    const googleDomainCount = organic.filter((item) => {
      const domain = String(item.domain ?? "").toLowerCase().replace(/^www\./, "");
      return domain === "google.com" || domain.startsWith("google.");
    }).length;
    const redirectCount = organic.filter((item) => {
      const url = String(item.url ?? "").toLowerCase();
      return /google\.[^/]+\/(goto|url\?)/i.test(url) || url.startsWith("/goto");
    }).length;

    if (redirectCount / organic.length >= 0.5) {
      throw new Error(
        `Unusable SERP export: ${redirectCount}/${organic.length} organic URLs are redirect wrappers (/goto or /url?). Re-fetch SERP from a clean provider.`
      );
    }
    if (googleDomainCount / organic.length >= 0.7) {
      throw new Error(
        `Unusable SERP export: ${googleDomainCount}/${organic.length} organic results have google.com as domain. Re-fetch SERP from a clean provider.`
      );
    }
  }
}

/**
 * @param {unknown} data — raw MCP SERP export or flat { people_also_ask, related_searches }
 */
export function extractSerpSeed(data) {
  validateSerpHealth(data);
  if (data.people_also_ask || data.related_searches) {
    return {
      people_also_ask: (data.people_also_ask ?? []).map(readQuestion).filter(Boolean),
      related_searches: (data.related_searches ?? []).map(readQuestion).filter(Boolean)
    };
  }

  const peopleAlsoAsk = [];
  const relatedSearches = [];

  for (const block of extractTaskItems(data)) {
    if (block.type === "people_also_ask") {
      for (const item of block.items ?? []) {
        const question = readQuestion(item);
        if (question) {
          peopleAlsoAsk.push(question);
        }
      }
    }
    if (block.type === "related_searches") {
      for (const item of block.items ?? block.related_searches_items ?? []) {
        const related = readQuestion(item);
        if (related) {
          relatedSearches.push(related);
        }
      }
    }
  }

  return {
    people_also_ask: peopleAlsoAsk,
    related_searches: relatedSearches
  };
}

function keywordFromLabsRow(row) {
  return String(
    row.keyword ??
      row.keyword_data?.keyword ??
      row.keyword_data?.keyword_info?.keyword ??
      ""
  ).trim();
}

function volumeFromLabsRow(row) {
  const info = row.keyword_data?.keyword_info ?? row.keyword_info ?? row;
  return Number(
    row.search_volume ??
      info.search_volume ??
      info.monthly_searches ??
      0
  );
}

function coreKeywordFromLabsRow(row) {
  const value =
    row.core_keyword ??
    row.keyword_data?.keyword_properties?.core_keyword ??
    row.keyword_properties?.core_keyword ??
    "";
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * @param {unknown} data — raw MCP Labs export or flat { items: [...] }
 * @param {string} source
 */
export function extractLabsItems(data, source) {
  const rows = extractTaskItems(data);
  const list = rows.length > 0 ? rows : Array.isArray(data) ? data : data.items ?? [];
  const flat = [];
  const seen = new Set();

  const pushRow = (keyword, search_volume, core_keyword, nestedSource) => {
    const key = keyword.toLowerCase();
    if (!keyword || seen.has(key)) {
      return;
    }
    seen.add(key);
    flat.push({
      keyword,
      search_volume,
      source: nestedSource ?? source,
      core_keyword
    });
  };

  for (const row of list) {
    const keyword = keywordFromLabsRow(row);
    const volume = volumeFromLabsRow(row);
    const core = coreKeywordFromLabsRow(row);
    pushRow(keyword, volume, core, source);

    const nested =
      row.related_keywords ??
      row.keyword_data?.keyword_properties?.related_keywords ??
      row.keyword_properties?.related_keywords ??
      [];
    let nestedCount = 0;
    for (const child of nested) {
      if (nestedCount >= 50) {
        break;
      }
      const childKw = keywordFromLabsRow(child);
      if (!childKw) {
        continue;
      }
      pushRow(childKw, volumeFromLabsRow(child), coreKeywordFromLabsRow(child), source);
      nestedCount += 1;
    }
  }

  return flat;
}

/**
 * @param {unknown} data — raw MCP search_intent export
 * @returns {Record<string, string>}
 */
export function extractSearchIntents(data) {
  const intents = {};
  const rows = extractTaskItems(data);
  const list = rows.length > 0 ? rows : Array.isArray(data) ? data : data.items ?? [];

  for (const row of list) {
    const keyword = keywordFromLabsRow(row);
    const intent =
      row.keyword_intent?.label ??
      row.search_intent ??
      row.keyword_data?.keyword_info?.search_intent_info?.main_intent ??
      row.keyword_data?.search_intent_info?.main_intent ??
      null;
    if (keyword && intent) {
      intents[keyword.toLowerCase()] = String(intent).toLowerCase();
    }
  }

  return intents;
}

function parseLabsArg(arg) {
  const [filePath, source] = arg.split(":");
  const base = path.basename(filePath, path.extname(filePath)).toLowerCase();
  const inferred = base.includes("suggest")
    ? "suggestions"
    : base.includes("idea")
      ? "ideas"
      : "related";
  return { filePath, source: source ?? inferred };
}

/**
 * @param {{ serpData?: unknown, labsFiles?: Array<{ data: unknown, source: string }>, intentData?: unknown }} input
 */
export function ingestMcpExports(input) {
  const serp = input.serpData ? extractSerpSeed(input.serpData) : null;
  const labsFiles = (input.labsFiles ?? []).map((file) => ({
    data: { items: extractLabsItems(file.data, file.source) },
    source: file.source
  }));
  const merged = mergeExpansionItems({ serp, labsFiles });
  const intents = input.intentData ? extractSearchIntents(input.intentData) : null;

  return { merged, intents, serp };
}

function main() {
  const opts = parseArgs(process.argv);

  if (!opts.serp && opts.labs.length === 0 && !opts.intent) {
    console.error(
      "Usage: node scripts/ingest-mcp-export.mjs --serp raw.json [--labs file.json:related] [--intent intent-raw.json] -o merged.json [--intent-out intents.json]"
    );
    process.exit(2);
  }

  const serpData = opts.serp ? loadJson(opts.serp) : null;
  const labsFiles = opts.labs.map((arg) => {
    const { filePath, source } = parseLabsArg(arg);
    return { data: loadJson(filePath), source };
  });
  const intentData = opts.intent ? loadJson(opts.intent) : null;

  const { merged, intents } = ingestMcpExports({ serpData, labsFiles, intentData });
  const mergedText = `${JSON.stringify(merged, null, 2)}\n`;

  if (opts.output) {
    writeFileSync(path.resolve(opts.output), mergedText, "utf8");
    console.error(`Wrote ${merged.items.length} merged items to ${opts.output}`);
  } else if (!opts.intentOut) {
    process.stdout.write(mergedText);
  }

  if (opts.intentOut && intents) {
    writeFileSync(path.resolve(opts.intentOut), `${JSON.stringify(intents, null, 2)}\n`, "utf8");
    console.error(`Wrote ${Object.keys(intents).length} intents to ${opts.intentOut}`);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main();
}
