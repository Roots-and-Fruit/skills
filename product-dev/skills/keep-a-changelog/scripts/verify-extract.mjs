#!/usr/bin/env node
/**
 * Check extract-release-notes.mjs against the fictional fixtures in examples/.
 *
 * Usage (from this skill directory):
 *   node scripts/verify-extract.mjs
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(scriptsDir, "..");
const extractScript = path.join(scriptsDir, "extract-release-notes.mjs");
const examplesDir = path.join(skillRoot, "examples");

const checks = [];

function check(id, pass, detail) {
  checks.push({ id, pass, detail });
}

function run(args, cwd) {
  try {
    const stdout = execFileSync(process.execPath, [extractScript, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, stdout, stderr: "" };
  } catch (error) {
    return {
      code: error.status ?? 1,
      stdout: error.stdout?.toString() ?? "",
      stderr: error.stderr?.toString() ?? "",
    };
  }
}

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "keep-a-changelog-"));
}

const extracted = run(
  ["--changelog", path.join(examplesDir, "changelog.md"), "--version", "1.4.0"],
  skillRoot
);
check(
  "E1",
  extracted.code === 0 &&
    extracted.stdout.includes("Released 2026-09-29.") &&
    extracted.stdout.includes("### Added") &&
    extracted.stdout.includes("Four roles") &&
    extracted.stdout.includes(
      "[Full changelog](https://github.com/example/example-app/compare/v1.0.0...v1.4.0)"
    ) &&
    !extracted.stdout.includes("Folder tabs"),
  "version notes come from CHANGELOG.md and omit Unreleased"
);

const closed = tempDir();
try {
  fs.copyFileSync(
    path.join(examplesDir, "changelog.md"),
    path.join(closed, "CHANGELOG.md")
  );
  fs.copyFileSync(
    path.join(examplesDir, "readme-fallback.txt"),
    path.join(closed, "readme.txt")
  );
  const missing = run(["--version", "9.9.9"], closed);
  check(
    "E2",
    missing.code === 1 &&
      missing.stderr.includes("CHANGELOG.md has no ## [9.9.9] heading."),
    "a missing heading fails closed and does not fall back to readme.txt"
  );
} finally {
  fs.rmSync(closed, { recursive: true, force: true });
}

const sliced = tempDir();
try {
  fs.copyFileSync(
    path.join(examplesDir, "changelog.md"),
    path.join(sliced, "CHANGELOG.md")
  );
  fs.copyFileSync(path.join(examplesDir, "readme.txt"), path.join(sliced, "readme.txt"));
  const slice = run(["--slice-readme"], sliced);
  const readme = fs.readFileSync(path.join(sliced, "readme.txt"), "utf8");
  check(
    "E3",
    slice.code === 0 &&
      readme.includes("= 1.4.0 =") &&
      readme.includes("**Added**") &&
      readme.includes("* Four roles") &&
      readme.includes("= 1.0.0 =") &&
      readme.includes("== Description ==") &&
      readme.includes("== Upgrade Notice ==") &&
      readme.includes("First public release.") &&
      !readme.includes("Unreleased") &&
      !readme.includes("Folder tabs"),
    "slice rewrites Changelog only and keeps Upgrade Notice"
  );
} finally {
  fs.rmSync(sliced, { recursive: true, force: true });
}

const fallback = tempDir();
try {
  fs.copyFileSync(
    path.join(examplesDir, "readme-fallback.txt"),
    path.join(fallback, "readme.txt")
  );
  const notes = run(["--version", "1.4.0"], fallback);
  check(
    "E4",
    notes.code === 0 &&
      notes.stdout.includes("## Changes in v1.4.0") &&
      notes.stdout.includes("- Four roles so a person can pick what the account is for."),
    "with no CHANGELOG.md, --version reads the matching readme section"
  );
} finally {
  fs.rmSync(fallback, { recursive: true, force: true });
}

let failed = 0;
for (const item of checks) {
  const mark = item.pass ? "PASS" : "FAIL";
  if (!item.pass) {
    failed += 1;
  }
  process.stdout.write(`${mark} ${item.id} ${item.detail}\n`);
}

if (failed) {
  process.stderr.write(`${failed} check(s) failed.\n`);
  process.exit(1);
}

process.stdout.write("verify-extract: ok\n");
