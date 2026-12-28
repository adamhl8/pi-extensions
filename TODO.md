# TODO

What's left to get these extensions published and into `~/homelab`. Work through it in order, and delete each item once it's done. Move anything a later session needs to know into `AGENTS.md`. Delete this file when it's empty.

The extensions were copied from `~/homelab/hosts/macbook/files/pi/extensions` at commit `f86da7e`. Until `homelab` switches over, it still runs its own copies, so **change an extension only here**.

## 1. First commit

- [ ] Adam runs `tofu apply`, which creates the public GitHub repo. The pre-commit hook fails until then, because `bask build` ends with `tofu-check`.
- [ ] Commit, add the remote, and push. Ask Adam first.
- [ ] Watch the first CI run. In `homelab`, the test "should not look for a finished workflow anymore" (now in `pi-guided-workflows`) timed out after 5 seconds in the CI run for `a0bfa09`. Nobody has looked into why. It passes on the Mac.
- [ ] Check whether `pi-lens` still reports errors like "Cannot find module 'arktype'" here. They're false: it was checking with its bundled TypeScript 5.9 instead of the repo's 7.1, and `tsc` is clean. If a new session still shows them, find out why it doesn't use the repo's TypeScript.

## 2. Releases

Each package gets its own version, tag, changelog, and npm release. Discuss the design with Adam before building it. `release.yml`, `.release-it.ts`, `release-it`, and `release-it-git-cliff` are missing for now, because the shared setup in `~/dev/configs` releases one package per repo.

Decide:

- [ ] How to pick what to release: one package at a time through an input on `release.yml`, or every package that changed.
- [ ] What goes in `@adamhl8/configs` and `release-it-git-cliff`, and what stays in this repo.

Found while testing `git-cliff` with tags like `pi-footer@0.1.0`:

- [ ] In a package's folder, `git-cliff` counts only that folder's commits, but it needs `--tag-pattern "^pi-footer@"`. Without it, it bumped from another package's tag. `release-it-git-cliff` has no option for this yet.
- [ ] **A fix in `packages/shared` doesn't count for any package**, even though its code ships in several. Adding `--include-path` for both folders fixed that. Add it only for the packages that use `shared`.
- [ ] **The changelog headings come out as `## [pi-footer@0.1.0]`, which Pi can't read**, so it wouldn't show the changelog after an update. Pi needs `## [0.1.0]`. The template is `cliff.base.toml` in `configs`, and it only strips a `v`.
- [ ] The base `.release-it.ts` has a fixed `v${version}` tag, and its hooks run `bask build` and `bask bundle`, which only exist at the root.

Then:

- [ ] Check that `NPM_CI_TOKEN` can publish new packages, both unscoped and under `@adamhl8`.
- [ ] Publish all six. The unscoped names (`pi-chat-divider`, `pi-guided-workflows`, `pi-dictation-cleanup`) were free on 2026-12-28, but nothing holds them until then.

## 3. Switch `~/homelab` over

Do this once all six are published, in one go.

- [ ] Check that nothing changed in `homelab`'s copies since `f86da7e`: `git log f86da7e.. -- hosts/macbook/files/pi/extensions`. Bring over anything that did.
- [ ] In `hosts/macbook/files/pi/settings.json`, add the six packages, with `npm:pi-chat-divider` first so the line stays on top. Remove `extensions/separator.ts` from `extensions`.
- [ ] Remove the six extension links from `hosts/macbook/dotfiles.ts`, and make sure they're also gone from `~/.pi/agent/extensions`. With both, every extension loads twice. Leave `extensions/subagent/config.json` there, because it belongs to `pi-subagents`.
- [ ] Delete `hosts/macbook/files/pi/extensions`, along with its entries in `knip.ts` and `oxlint.config.ts` and the dependencies only it used (`yaml`, `@earendil-works/*`, maybe more). `bask lint` finds those.
- [ ] Keep `hosts/macbook/files/pi/workflows`. It holds Adam's own workflows. The test that checked them against the real loader is gone, so a mistake in one only shows up when it's started.
- [ ] Update `homelab`'s `AGENTS.md`, which still describes `separator.ts`, `dictation.ts`, `learn.ts`, and `workflow.ts`, and how the extensions are linked.
- [ ] Adam runs `tsinfra apply`. Then try each one for real: a dictation, a notification, a full `/learn`, and a workflow. The first three were never tried from the built packages.

## 4. Move the overrides into `~/dev/configs`

- [ ] Teach the base configs about `packages/*`: `knip`'s `project`, the `bunisms` rules in `oxlint`, and the `dist/` exclude in `tsconfig`. Then remove the overrides here.
- [ ] Make `bask bump-deps` cover workspaces, so `.ncurc.yml` can go.
- [ ] Add monorepos to `~/dev/adamhl8/ts-repo-spec.md`.

## Later, maybe

- [ ] Add images or GIFs to the READMEs. Pi's package gallery can show one too, through `pi.image` in `package.json`.
- [ ] Turn hard-coded choices into settings. Start with the model in `pi-dictation-cleanup`, because the extension does nothing useful without Anthropic. Others are the 200k tokens in `pi-session-learnings`, and what `pi-footer` hides from `pi-plan-limits`.
