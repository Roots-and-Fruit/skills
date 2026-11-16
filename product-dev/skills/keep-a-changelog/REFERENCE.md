# Reference

Source of truth for format, voice, the WordPress readme mapping, and the extract script. `SKILL.md` is the process. Follow this file when writing or cutting a changelog.

## Format

Follow [Keep a Changelog 2.0.0](https://keepachangelog.com/en/2.0.0/).

### Header

```markdown
# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/2.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
```

Use Semantic Versioning unless the project already publishes a different scheme. One file uses one scheme.

### Headings

```markdown
## [Unreleased]

## [1.4.0] - 2026-09-29
```

- Unreleased has no date.
- Shipped versions always have an ISO date (`YYYY-MM-DD`).
- Square brackets around the version. Compare links at the bottom use the same labels.

One optional summary paragraph is allowed under a shipped heading, before the first `###` type. One or two sentences. It is a summary of the release, not a launch pitch.

### Types

Use only these headings, in this order, and omit empty ones:

1. `### Added`
2. `### Changed`
3. `### Deprecated`
4. `### Removed`
5. `### Fixed`
6. `### Security`

Breaking changes stay in the matching type (usually Changed or Removed) and start with `**Breaking:**`.

### Lists

Hyphen bullets (`- `). One idea per bullet. Nested bullets only when a parent needs two short clarifiers.

### Compare links

At the bottom of the file, when the project has a GitHub remote:

```markdown
[Unreleased]: https://github.com/example/example-app/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/example/example-app/compare/v1.0.0...v1.4.0
[1.0.0]: https://github.com/example/example-app/releases/tag/v1.0.0
```

Update Unreleased and the new version when cutting a release. The oldest version points at its tag. Use the project's real owner, repo, and tag prefix. `v` is the usual prefix. Match the tags the repo already uses.

## Voice

Audience: a person reading the release on GitHub or on a project site. They may not know the product.

Write human language. A person should know what changed for them without opening the diff.

### Shape

- Lead with the user-facing change, then a short why when it helps.
- Name the thing they will see (a screen, a control, a message).
- While work is landing, one bullet per notable change. Leave Unreleased unconsolidated day to day.
- Each bullet is one outcome.

### Release pass

Run this only when cutting a version, after bullets that did not ship are gone.

Each shipped bullet needs enough context that a reader can tell what changed and why it matters. The name of a control is not enough when the job of that control is not obvious.

- Merge bullets that are one outcome split across several notes: parts of the same screen, the same window, or the same list.
- Keep separate bullets when the moments are different. Creating a record and coming back to it later are two moments. A bug fix stays out of a feature bullet.
- Add a short clause of context: what the screen is for, what the person does with it, or why the change is there.
- Security issues and `**Breaking:**` stay their own bullets.
- A release stays a list. It does not collapse into one paragraph, or into "various improvements".

As you go:

- Folder tabs leave room for the label.
- List links are underlined. The first column is Name. Remove is red, and View has an eye.

At release, those are one bullet:

- Folder tabs leave room for the label. On the list, links are underlined, the first column is Name, Remove is red, and View has an eye.

As you go, a password placeholder is enough. At release, say what it is for:

- The connect prompt names the account for this site and that username, and leaves a placeholder so the password stays out of the chat.

### Never write

- "Various improvements", "bug fixes", "under the hood", "refactored", or "updated dependencies" as the whole bullet.
- Chat leftovers: entertained, considered, tested, tried, prototype, spike.
- Work that will not ship: local-only scripts, scratch notes, environment tricks.
- Implementation names the reader will not search for.

### Always

- User-facing bugs that shipped go under `### Fixed`.
- A bug introduced and corrected before it shipped does not get a bullet.
- Security issues that shipped go under `### Security`. Name the issue. A patch is not "hardening" when it fixes a vulnerability.
- `**Breaking:**` on the first line of a compatibility break (removed hook, changed default, required runtime bump).

### Good

- Four roles (Web, Editor, Writer, Analyst) so a person can pick what the account is for without flipping every switch.
- Fixed a crash on the account screen when no capabilities were registered yet.

### Bad

- Implemented persona architecture and catalog filing.
- Various UI tweaks and cleanup.
- Explored a third-party API in a local experiment.

## WordPress readme slice

`CHANGELOG.md` is the source of truth. `readme.txt` `== Changelog ==` is a derived view for the plugin directory. Skip this section when the project has no `readme.txt`.

### Rules

- Never put `## [Unreleased]` in `readme.txt`.
- Never rewrite Changelog bullets by hand in `readme.txt` when `CHANGELOG.md` exists. Change `CHANGELOG.md`, then `--slice-readme`.
- Keep `== Upgrade Notice ==` as its own section. That text is short (aim under 300 characters per version) and is not a copy of the changelog. The script does not write it.
- `Stable Tag` in the readme header tracks the directory stable, which may lag GitHub.

### Mapping

| CHANGELOG.md | readme.txt |
|--------------|------------|
| `## [1.4.0] - 2026-09-29` | `= 1.4.0 =` then a `Released 2026-09-29.` line |
| `### Added` | `**Added**` |
| `- item` | `* item` |
| `**Breaking:**` | keep |

The script stops at the next `== ` section. It does not touch Description, Installation, FAQ, or Upgrade Notice.

If the changelog is long enough to blow the directory readme size, keep the latest versions in `readme.txt` and add one line pointing at `CHANGELOG.md` on GitHub. Ask before dropping history. The script slices every shipped version. Trimming history is a manual follow-up after you have agreed which versions to drop.

### Command

```bash
node .github/scripts/extract-release-notes.mjs --slice-readme
```

The script fails if `CHANGELOG.md` is missing, if `readme.txt` is missing, or if `readme.txt` has no `== Changelog ==` section.

## Script contract

`scripts/extract-release-notes.mjs` (Node 18+, standard library only).

```text
extract-release-notes.mjs --version <x.y.z> [--out <file>] [--changelog <path>] [--readme <path>]
extract-release-notes.mjs --slice-readme [--changelog <path>] [--readme <path>]
```

Defaults: `CHANGELOG.md` and `readme.txt` in the working directory.

| Situation | Result |
|-----------|--------|
| `--version` and `CHANGELOG.md` contains `## [x.y.z]` | Notes on stdout (or `--out`). Body is the section, plus `Released YYYY-MM-DD.` when the heading has a date, plus `[Full changelog](url)` when that version has a compare link. |
| `--version`, `CHANGELOG.md` exists, heading missing | Exit 1. Does not read `readme.txt`. |
| `--version`, no `CHANGELOG.md`, `readme.txt` has `= x.y.z =` | Notes from that readme section, under `## Changes in v x.y.z`. Fallback for projects that have not adopted `CHANGELOG.md` yet. |
| `--version`, neither file, or an empty body | Exit 1. |
| `--slice-readme` | Rewrites `== Changelog ==` from every shipped heading. Omits Unreleased. Exit 1 when `CHANGELOG.md` is missing, `readme.txt` is missing, the Changelog heading is missing, or no shipped version exists. |

`--slice-readme` writes the file in place. Run it only after the version cut.
