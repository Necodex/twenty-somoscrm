## Fork workflow

This repo is our fork (`origin`, `Necodex/twenty-somoscrm`) of Twenty (`upstream`, `twentyhq/twenty`). The goal is to stay close to upstream so we keep receiving its updates.

- A fresh clone has no `upstream` remote. Add it before syncing: `git remote add upstream https://github.com/twentyhq/twenty.git`.
- `main` mirrors `upstream/main` and only ever fast-forwards from it. Never commit to `main`.
- `develop` is the default branch and holds our work. Branch `feat/*` and `fix/*` from `develop` and open PRs against it.
- To sync: fast-forward `main` from `upstream/main`, then merge `main` into `develop` through a PR. Never rebase `develop`.
- Never push to `upstream`, and never open issues or PRs there unless asked.
- Prefer, in order: product configuration, a Twenty App (`packages/twenty-docs/developers/extend/apps`), an upstream contribution, and only then a change to core code.
- Avoid editing upstream files (including the root `CLAUDE.md`). Put our additions in new files, such as this one, so syncs do not conflict.

## Agent skills

### Issue tracker

GitHub Issues on the fork `Necodex/twenty-somoscrm`, never upstream `twentyhq/twenty`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
