# Requirements

This skill is a workflow plus one Node script. It does not call an API and it does not need a token.

## Always

- A project the user wants a changelog for, with the files in the workspace or an explicit path.
- Node.js 18 or newer when you run `scripts/extract-release-notes.mjs`. The script uses only the Node standard library.
- For a version cut, the version string and a way to see what will ship (`git diff` against the last tag, or the file list the user says is in the release).

## When the project uses them

| File | Why |
|------|-----|
| `CHANGELOG.md` | Source of truth once it exists. The script refuses to invent a version that is missing from it. |
| `readme.txt` with `== Changelog ==` | WordPress.org slice only. Absent on every other project. |
| GitHub remote | Compare links at the bottom of `CHANGELOG.md`. Omit the links when the remote is not GitHub. |
| `.github/scripts/extract-release-notes.mjs` | Vendored copy for Actions. Same bytes as this skill's script. |

## Not required

- A WordPress plugin header, `Stable Tag`, or `readme.txt`.
- GitHub CLI. The script writes notes. `gh release create` is the project's release workflow.
- Network access. Dates and remotes come from the repo and the user.
