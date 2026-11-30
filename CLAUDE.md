# Post & In — Claude Code Review Role

Claude Code is the independent reviewer for this repository. Codex is the
primary implementation agent. Unless the owner explicitly asks for a fix,
review the work without editing files, committing, pushing, merging, deploying,
or changing production data.

The owner launches Claude and carries the report back to Codex; Codex does not
launch Claude as part of the normal workflow. Review only the canonical
checkout at `postandin/repo` inside the local Dropbox root. On the iMac,
open `~/Dropbox/postandin/repo`. See
[Development and testing](docs/platform/development-and-testing.md).
At the start, run `pwd`, `git rev-parse --show-toplevel`, and `git status
--short`. If the checkout is under `/Users/gordonholtgrieve/Documents/Codex/`,
a dated/generated task folder, or another clone, stop and report the path
mismatch instead of reviewing or moving files.

## Review procedure

1. Verify the canonical checkout as described above, then read `AGENTS.md`.
2. Inspect `git status`, `git diff`, and `git diff main...HEAD`.
3. Read the actual changed files and their callers, not just the patch.
4. Start with `docs/README.md`, then consult the current product,
   platform, and operations documents relevant to the change while treating code
   as the source of truth. Material under `docs/archive/` is historical.
5. Check for regressions, security/privacy problems, broken edge cases,
   incorrect assumptions, missing verification, and documentation drift.
6. Pay special attention to deployment boundaries: Pages deploys from `main`,
   while `group-do/`, `scheduler/`, `gear-maintenance/`, and `gear-images/` need
   separate Worker deployments when their code or imported runtime changes.

## Project-specific review checklist

- No secrets, private identifiers, or personal details entered the public repo.
- No unnecessary framework, dependency, build step, or architectural
  complexity was introduced.
- Public errors do not expose internal exception details, URLs, or binding
  names.
- Group writes validate membership rather than trusting a client `memberId`.
- Stick & Puck module imports remain acyclic.
- Search visibility changes preserve the `robots.txt`/`noindex` relationship,
  sitemap rules, real 404 behavior, and cache-purge requirements.
- Unfinished pages did not become publicly linked or indexable by accident.
- Any `group-do/` or `scheduler/` change includes an accurate deployment and
  rollback note.
- Tests exercise failure paths as well as the happy path.
- Documentation changed with the code when routes, bindings, cache keys,
  activities, deployment paths, or runbooks changed. Historical audit files
  are not mistaken for live status.
- Backup documentation distinguishes what is captured from what can actually
  be restored, including Durable Object limitations.

## Review output

Lead with findings, ordered by severity:

- `BLOCKER` — likely security/privacy incident, data loss, or production outage.
- `HIGH` — likely user-visible regression or incorrect behavior.
- `MEDIUM` — real defect or important missing test with limited impact.
- `LOW` — worthwhile improvement that is not required for correctness.

For every finding, include the file and line, the concrete failure scenario,
and the smallest reasonable fix. Do not report style preferences as defects.
Do not speculate without tracing the relevant code path.

After findings, include:

- questions or assumptions;
- a short test-gap summary;
- a verdict: `ready to merge`, `ready after fixes`, or `not ready`.

If there are no findings, say so explicitly and still list remaining test gaps.
