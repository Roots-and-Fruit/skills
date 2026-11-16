---
name: Keep-a-Changelog
description: >
  Use when writing a changelog, updating Unreleased notes, cutting a release,
  or drafting GitHub release notes from Keep a Changelog. CHANGELOG.md is the
  source of truth. When a WordPress readme.txt exists, the script slices shipped
  versions into its Changelog section.
version: 1.0.0
---

# Keep a Changelog

## Purpose

Record notable changes in a [Keep a Changelog 2.0.0](https://keepachangelog.com/en/2.0.0/) file, keep Unreleased current while work lands, and cut a dated version only from what actually ships. GitHub release notes come from that version section.

**Public skill:** Any project with a changelog. WordPress `readme.txt` is used only when that file is present.

**Packaging:** Tier **B** ([`write-a-skill`](../../../utilities/write-a-skill/SKILL.md)). Format, voice, the WordPress slice, and the script contract are in `REFERENCE.md`.

Force-load: *"Use the keep a changelog skill to …"*

## Not this skill

- Commit messages and git tag annotations.
- GitHub `--generate-notes`, or bullets taken from `git log` subjects.
- Entries invented from the conversation. The tree is the source of truth at ship time.
- Launch announcements, store listings, or upgrade-notice marketing. Upgrade Notice, when a WordPress readme has one, stays a separate short note.

## Input policy

- The version, the ship date, and the GitHub owner/repo come from the project (version header, tag, `git remote`) or from the user. Do not invent them.
- Bullets come from existing Unreleased notes, rewritten against the files that will ship. Do not add a change that is only in the chat.
- If a date for an existing release is unknown, ask once. Leave that heading undated until the user answers.

## Quick start

1. Confirm which branch this is: **as you go**, **ship**, **first changelog**, or **WordPress slice**.
2. Read `CHANGELOG.md` when it exists. Read `REFERENCE.md` before writing bullets or cutting a version.
3. On **ship**, finish the audit before any version heading exists.
4. On **ship** or **WordPress slice**, run `scripts/extract-release-notes.mjs`. Paste nothing into `readme.txt` by hand.

**Reference:** `REFERENCE.md`  
**Examples:** `EXAMPLES.md`  
**Requirements:** `REQUIREMENTS.md`

## As you go

When a notable change lands in the tree that will ship, add a bullet under `## [Unreleased]` the same day.

**Completion criterion:** the new bullet sits under the matching type heading (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`), Unreleased has no date, and the note describes something in the tree. Empty type headings are absent. Ideas, local-only experiments, and files that will not ship are absent.

## Ship

Do not cut Unreleased into a version heading until this check finishes.

1. Inventory the current Unreleased bullets.
2. Diff against what will ship: `git diff <last-tag>...HEAD`, plus uncommitted files that will be in the release. Ignore paths the project excludes from the release artifact.
3. Delete bullets that are not in that tree. Direction changes, reverted work, and "we tried X" do not belong.
4. Rewrite bullets that shipped in a different form than Unreleased described.
5. Consolidate with the release pass in `REFERENCE.md`. This pass happens only now.
6. Move that body under `## [x.y.z] - YYYY-MM-DD` (today, ISO). Leave an empty `## [Unreleased]` above it.
7. Update compare links at the bottom. Use the project's real GitHub remote. When there is no GitHub remote, omit the links and say so.
8. When the project publishes a version in a plugin or package header, bump that header to the same version.
9. Run the extract script for this version. The notes file is the GitHub release body.

**Completion criterion:** every remaining bullet is in the release tree, security issues and `**Breaking:**` are their own bullets, the new heading has an ISO date, Unreleased is empty, and the script exits 0 for that version.

## First changelog

When `CHANGELOG.md` is missing, create it from an existing changelog the project already published (a `readme.txt` Changelog section, GitHub release notes, or a `CHANGELOG` file in another format). Do not invent dates.

**Completion criterion:** the file matches the header and heading rules in `REFERENCE.md`, and every dated version uses a date you could point to. Unknown dates are a question, not a guess.

## WordPress readme

Load this branch only when `readme.txt` exists, or the user asks for the WordPress.org changelog.

After the version cut, run `--slice-readme`. The script replaces the `== Changelog ==` section and leaves every other section alone. `== Upgrade Notice ==` stays hand-written. When this release is the directory stable, set `Stable Tag` to the same version. A GitHub-only release can leave `Stable Tag` where it is.

**Completion criterion:** `readme.txt` has no Unreleased section, its Changelog entries match the shipped headings in `CHANGELOG.md`, and Upgrade Notice is unchanged unless the user supplied new notice text.

## Script authority (non-negotiable)

`scripts/extract-release-notes.mjs` is the source of truth for the GitHub notes body and for the `readme.txt` Changelog section.

- Run the script. Do not retype its output into the release or the readme.
- If the script exits non-zero, report the error and stop. Do not fall back to `git log`, `--generate-notes`, or a hand-written slice.
- A missing `## [x.y.z]` heading in an existing `CHANGELOG.md` is a failure. Do not switch to `readme.txt` to paper over it.
- You may explain a failure and fix `CHANGELOG.md`. You may not soften the script's result.

## Vendoring

GitHub Actions cannot see this skill. When a repo cuts releases in Actions, copy `scripts/extract-release-notes.mjs` to `.github/scripts/extract-release-notes.mjs` and keep the copies identical.

```yaml
- name: Extract changelog for this version
  shell: bash
  env:
    RELEASE_VERSION: "1.4.0"
  run: |
    set -euo pipefail
    NOTES_FILE="${RUNNER_TEMP}/release-notes.md"
    node .github/scripts/extract-release-notes.mjs \
      --version "$RELEASE_VERSION" \
      --out "$NOTES_FILE"
    echo "notes_file=${NOTES_FILE}" >> "$GITHUB_OUTPUT"
```

Set `RELEASE_VERSION` from the version you are tagging. Then `gh release create` with `--notes-file` pointed at that file.

## Local commands

From a checkout that has vendored the script:

```bash
node .github/scripts/extract-release-notes.mjs --version 1.4.0
node .github/scripts/extract-release-notes.mjs --slice-readme
```

From this skill, against a changelog anywhere:

```bash
node scripts/extract-release-notes.mjs --changelog CHANGELOG.md --version 1.4.0
node scripts/extract-release-notes.mjs --slice-readme --changelog CHANGELOG.md --readme readme.txt
```

Script check for this package:

```bash
node scripts/verify-extract.mjs
```

## Done definition

- Unreleased notes added during the work describe files that will ship, under a Keep a Changelog type, with no date on Unreleased.
- A version cut was audited against the release diff. Bullets that did not ship are gone.
- The new heading is `## [x.y.z] - YYYY-MM-DD`, and compare links match the real remote or are omitted on purpose.
- GitHub notes were printed by the script for that version.
- When `readme.txt` exists, `--slice-readme` updated only `== Changelog ==`, and Unreleased is not in that file.
