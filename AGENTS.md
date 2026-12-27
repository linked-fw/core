# AGENTS.md — @_linked/core repository

## Repository structure

Single-package repository for `@_linked/core` (query DSL, SHACL shape decorators, package registration, LinkedStorage). No internal package dependencies.

Tests: `npm test`

Live Fuseki tests: wrap them in `describeFuseki` (`src/test-helpers/fuseki-live.ts`), never an early `return`. They run only against a Fuseki the environment names explicitly: `FUSEKI_BASE_URL` (e.g. `http://localhost:<free port>`) and `FUSEKI_ADMIN_PASSWORD` must both be set. There is no default port or password; without them global setup contacts no Fuseki, the live blocks are skipped locally, and the run fails under `CI` or `REQUIRE_FUSEKI=1`, naming the variables. Never point them at another project's store. Use a store of your own: global setup starts one when the URL is unreachable (Docker, `src/tests/docker-compose.test.yml`, compose project `linked-core-test-<port>` or `LINKED_CORE_TEST_COMPOSE_PROJECT`) on the inferring image `ghcr.io/linked-fw/fuseki` (`LINKED_FUSEKI_IMAGE` for another), and stops it after the run. It deletes datasets a killed run left (only core's own prefix, `linked-core-test-`, so give each concurrent run its own store), and fails the run when the store does not infer `rdf:type` through `rdfs:subClassOf` (a stock Fuseki). `npm run test:fuseki` runs only the live blocks. CI runs `npm run test:ci`, which sets the two variables for the runner's own store and refuses to run outside GitHub Actions.

## The wire contract (`translations/contract/`)

Libraries in other languages build on it: the JSON of every query, the Turtle and hash of every shape, answers, routing and syncs. It is generated from core, and `src/tests/wire-contract.test.ts` fails when the two differ. So a change of core that shows there (the DSL, the JSON, refusals, validation, shape metadata, syncs, routing) is done in this order:

1. New behaviour gets a case in `src/test-helpers/wire-contract/cases/` (`wire` for what core writes, `refused` for what it refuses). A new DSL member without a case fails the test.
2. Run `npm run contract:update` and read the whole diff of `translations/contract/cases/`. Every changed case must be one you meant to change. One you did not is a regression: fix core, never the case.
3. Change the rule in `SPEC.md` (written by hand, checked by nobody but you), and say in `README.md` what a library has to do.
4. The version. A contract counts as released once it is on `main`; `src/test-helpers/wire-contract/releases.json` lists each with its digest. If the version you have is on `main` (`git show origin/main:src/test-helpers/wire-contract/releases.json`), raise `CONTRACT_REVISION` in `generate.ts` by one; a new `WIRE_VERSION` sets it back to 0. The update adds the line of a new version, which so gets to `main` with the branch that made it. If the contract changes again on that same branch, remove the branch's own line and update again. Never touch a line that is on `main`.
5. After a merge conflict in the generated files (`version.json` always has one), take either side of them, keep every line `main` has in `releases.json`, raise the revision above those, and run the update again.

`npm run contract:cases` writes the cases as Markdown for reading (`CASES.md`, not in git), with core's message for each refusal.

## Agent docs (`docs/`)

Use this folder structure:

- `docs/ideas` — brainstorming and exploration notes
- `docs/plans` — architecture and implementation planning docs
- `docs/reports` — implementation status, deviations, and wrap-up reports
- `docs/architecture` — durable architecture/process references (e.g. [publishing](docs/architecture/publishing.md) — the release/npm-publish flow; **run only with explicit user consent**)
- `docs/agents/skills` — workflow and mode skill definitions

For `docs/ideas`, `docs/plans`, and `docs/reports`: files are numbered with a 3-digit prefix for ordering within each folder. Names should be explicit about contents (lowercase-dash format). Each file starts with YAML frontmatter:

```yaml
---
summary: One-line description of what this document covers
packages: [core, react]
---
```

```bash
ls docs/ideas docs/plans docs/reports
head -4 docs/ideas/*.md
head -4 docs/plans/*.md
head -4 docs/reports/*.md
find docs/agents/skills -name SKILL.md | sort
```

## Workflow skill

Prefer using the `workflow` skill for any task that touches code or changes plans/docs.
If mode is not already explicit, ask whether to start with `ideation` (brainstorming) or `plan` before implementation work.
