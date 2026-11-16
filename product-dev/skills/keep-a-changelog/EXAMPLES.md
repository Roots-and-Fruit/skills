# Examples

Fictional project: `example/example-app`. Real names belong in the user's repository, not in this skill.

Fixtures the script check reads:

- `examples/changelog.md`
- `examples/readme.txt` (plugin readme before a slice)
- `examples/readme-fallback.txt` (readme-only project, no `CHANGELOG.md`)

## Prompts

As you go:

> The list screen now leaves room for the folder label. Add the changelog note.

Ship:

> Cut 1.4.0 from Unreleased. Audit it against the diff from v1.0.0, then give me the GitHub notes.

WordPress:

> Slice the changelog into readme.txt. Leave Upgrade Notice alone. This build is the directory stable.

## As you go, then release pass

While the work is landing, Unreleased has separate notes:

- Folder tabs leave room for the label.
- List links are underlined. The first column is Name. Remove is red, and View has an eye.

At release those are one outcome:

- Folder tabs leave room for the label. On the list, links are underlined, the first column is Name, Remove is red, and View has an eye.

A bug that was introduced on a branch and fixed before the tag does not appear. A crash that shipped in 1.4.0 does:

- Fixed a crash on the account screen when no capabilities were registered yet.

## What the script prints for 1.4.0

From `examples/changelog.md`:

```markdown
Released 2026-09-29.

### Added

- Four roles (Web, Editor, Writer, Analyst) so a person can pick what the account is for without flipping every switch.

### Fixed

- Fixed a crash on the account screen when no capabilities were registered yet.

[Full changelog](https://github.com/example/example-app/compare/v1.0.0...v1.4.0)
```

Unreleased is not in that output. The in-progress folder-tab note stays in `CHANGELOG.md` until the next cut.

## readme.txt after `--slice-readme`

`examples/readme.txt` starts with a 1.0.0 Changelog and an Upgrade Notice. After a slice from `examples/changelog.md`, Changelog contains 1.4.0 and 1.0.0, type headings are `**Added**`, bullets are `*`, and `== Upgrade Notice ==` is the same text as before. There is no Unreleased block.

## Bullets

Good:

- Four roles (Web, Editor, Writer, Analyst) so a person can pick what the account is for without flipping every switch.
- **Breaking:** Requires PHP 7.4. Sites on PHP 7.3 will not activate this version.

Bad:

- Implemented persona architecture and catalog filing.
- Various UI tweaks and cleanup.
- Explored a third-party API in a local experiment.
