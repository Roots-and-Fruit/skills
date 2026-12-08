/**
 * Small shared primitives — no business logic, no normalize-fanout import (avoids cycles).
 */

export const COVERED_STATUSES = new Set(["hub", "spoke", "broken_spoke", "hub_serp_only"]);

export const TIER_RANK = { serp_native: 4, core: 3, facet_drift: 2, adjacent: 1 };
export const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };

export function rowSources(row) {
  const raw = row.sources ?? row.source ?? [];
  return Array.isArray(raw) ? raw : [raw];
}

export function normalizeKeyword(keyword) {
  return String(keyword ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const MATCH_STOPWORDS = new Set([
  "a", "an", "the", "for", "to", "on", "in", "with", "and", "or", "of", "is", "at", "by"
]);

export function singularToken(token) {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 3 && token.endsWith("s") && !/(ss|us|is)$/.test(token)) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenizeForMatch(text) {
  return normalizeKeyword(text)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0 && !MATCH_STOPWORDS.has(token))
    .map(singularToken);
}

/**
 * Order-, stopword-, and plural-insensitive key: "membership plugins for wordpress"
 * and "wordpress membership plugin" share one key.
 * Optionally normalizes user-supplied brand aliases to a shared canonical token.
 * @param {string} keyword
 * @param {{ brandAliases?: string[] }} [options]
 */
export function keywordMatchKey(keyword, options = {}) {
  let text = normalizeKeyword(keyword).replace(/[^\p{L}\p{N}\s]/gu, " ");
  const aliases = Array.isArray(options.brandAliases)
    ? options.brandAliases.map((a) => normalizeKeyword(a).replace(/[^\p{L}\p{N}\s]/gu, " ")).filter(Boolean)
    : [];

  if (aliases.length > 1) {
    const sortedAliases = [...aliases].sort((a, b) => b.length - a.length);
    const canonical = "__brand_alias__";
    for (const alias of sortedAliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      text = text.replace(new RegExp(`\\b${escaped}\\b`, "gi"), canonical);
    }
  }

  return [...new Set(tokenizeForMatch(text))].sort().join(" ");
}

export function isSuggestionOnlyPermutation(row) {
  if (row.dimension !== "core_variant" || row.on_seed_serp) {
    return false;
  }
  const sources = rowSources(row);
  return sources.length > 0 && sources.every((s) => s === "suggestions");
}

export function isRootAnchorUrl(anchorUrl) {
  if (!anchorUrl) {
    return true;
  }
  try {
    const url = new URL(anchorUrl);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    return path === "/";
  } catch {
    return true;
  }
}
