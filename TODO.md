# TODO

What's left to get these extensions published and into `~/homelab`. Work through it in order, and delete each item once it's done. Move anything a later session needs to know into `AGENTS.md`. Delete this file when it's empty.

The extensions were copied from `~/homelab/hosts/macbook/files/pi/extensions` at commit `f86da7e`. That folder is now `hosts/macbook/pi/extensions`. Until `homelab` switches over, it still runs its own copies, so **change an extension only here**.

## 1. Support monorepos in `~/dev/configs`

`@adamhl8/configs` expects one package per repo. Fix that there first, so this repo doesn't need workarounds. Build only what this repo needs, because it's the only monorepo so far. Try the changes here before publishing a new version of `configs`.

`~/dev/configs` had uncommitted changes on 2026-12-28 that switch the dependency report from Claude to Pi. Adam commits those first.

### Base configs and tasks

- [ ] Teach the base configs about `packages/*`: `knip`'s `project`, the `bunisms` rules in `oxlint`, and the `dist/` exclude in `tsconfig`. The overrides in this repo show what each one needs.
- [ ] Make `bask bump-deps` cover every package, so `.ncurc.yml` can go. The report from `-r` needs it too, because `dep-report.ts` only reads the root `package.json`.
- [ ] Add monorepos to `~/dev/adamhl8/ts-repo-spec.md`.

### Releases

Each package gets its own version, tag, changelog, GitHub release, and npm release. Decided with Adam:

- `bask release pi-footer pi-notify` releases the named packages in turn, in one run of `release.yml`. It stops at the first failure, and he reruns it with the ones that are left.
- `bask release` without names lists each package's next version and unreleased commits, and releases nothing. In a repo with one package it still releases.
- It doesn't release every package that changed, because he decides which changes are worth a release. `git-cliff` also bumps a package for any commit in its folder, even `docs:` or `ci:`.
- Tags look like `pi-footer@0.1.0`, with the folder's name and no scope.
- The first versions are `0.1.0`, with only "Initial release" in the changelog.

What it has to handle, found by trying `git-cliff` 2.14.2 and Bun in this repo:

- [ ] **Tags:** in a package's folder, `git-cliff` counts only that folder's commits, but it needs `--tag-pattern "^pi-footer@"`. Without it, it bumped from another package's tag.
- [ ] **First release:** with a tag pattern and no matching tag, `git-cliff --bumped-version` fails. The first version has to be given explicitly.
- [ ] **`shared`:** a fix in `packages/shared` doesn't count for any package, even though its code ships in several. Adding `--include-path` for both folders fixed that. Add it only for `pi-footer`, `pi-guided-workflows`, and `pi-session-learnings`. `pi-chat-divider` only uses `shared` in its tests.
- [ ] **Headings:** the changelog headings come out as `## [pi-footer@0.1.0]`, which Pi can't read, so it wouldn't show the changelog after an update. Pi needs `## [0.1.0]`. The template in `cliff.base.toml` only strips a `v`.
- [ ] **Hooks:** the base `release-it` config runs `bunx bask build` and `bunx bask bundle`, and Bask doesn't find the root's `bask.ts` from a package's folder. The config also has a fixed `v${version}` tag.
- [ ] **`bun.lock`:** it holds each package's version, so the release commit has to include the updated file. After a bump, `bun install` changes it, and `bask build` fails in CI when a file changed.
- [ ] **`release.yml`:** it needs an input for the names.

Still open:

- [ ] Whether `release-it-git-cliff` gets options for the tag pattern and the paths. `git-cliff` also reads them from `GIT_CLIFF_TAG_PATTERN` and `GIT_CLIFF_INCLUDE_PATH`, so the plugin may not need to change.

## 2. Use the new `configs` here

- [ ] Update `@adamhl8/configs`. Remove the overrides in `knip.ts`, `oxlint.config.ts`, and `tsconfig.json`, and delete `.ncurc.yml`. Update the Tooling section of `AGENTS.md` to match.
- [ ] Add what's missing for releases: `release.yml`, the `release-it` config, `release-it`, and `release-it-git-cliff`.

## 3. Publish

- [ ] Publish all six. `NPM_CI_TOKEN` can create new packages. The unscoped names (`pi-chat-divider`, `pi-guided-workflows`, `pi-dictation-cleanup`) were free on 2026-12-28, but nothing holds them until then.

## 4. Switch `~/homelab` over

Do this once all six are published, in one go.

- [ ] Check that nothing changed in `homelab`'s copies since `f86da7e`: `git diff f86da7e:hosts/macbook/files/pi/extensions HEAD:hosts/macbook/pi/extensions`. Bring over anything that did.
- [ ] In `hosts/macbook/pi/settings.json`, add the six packages, with `npm:pi-chat-divider` first so the line stays on top. Remove `extensions/separator.ts` from `extensions`.
- [ ] Remove the six extension links from `hosts/macbook/pi.ts`, and make sure they're also gone from `~/.pi/agent/extensions`. With both, every extension loads twice. Leave `extensions/subagent/config.json` there, because it belongs to `pi-subagents`.
- [ ] Delete `hosts/macbook/pi/extensions`, along with its entries in `knip.ts` and `oxlint.config.ts` and the dependencies only it used (`yaml`, `@earendil-works/*`, maybe more). `bask lint` finds those.
- [ ] Rename `hosts/macbook/pi/workflows` to `guided-workflows`, and link it to `~/.pi/agent/guided-workflows` in `hosts/macbook/pi.ts`. Make sure the old `~/.pi/agent/workflows` link is gone. The folder holds Adam's own workflows. The test that checked them against the real loader is gone, so a mistake in one only shows up when it's started.
- [ ] Update `homelab`'s `AGENTS.md`, which still describes `separator.ts`, `dictation.ts`, `learn.ts`, and `workflow.ts`, and how the extensions are linked. It also mentions the `workflows` folder, and the `README.md` mentions `.workflow`.
- [ ] Rename `.workflow` to `.guided-workflows` in `~/dev/configs`, `~/dev/bask`, `~/dev/tsinfra`, `~/dev/release-it-git-cliff`, and `~/homelab`. `configs` and `bask` had unfinished runs on 2026-12-29. A session that was on a run needs `/workflow resume` once.
- [ ] Adam runs `tsinfra apply`. Then try each one for real: a dictation, a notification, a full `/learn`, and a workflow. The first three were never tried from the built packages.

## Later, maybe

- [ ] Add images or GIFs to the READMEs. Pi's package gallery can show one too, through `pi.image` in `package.json`.
- [ ] Turn hard-coded choices into settings. Start with the model in `pi-dictation-cleanup`, because the extension does nothing useful without Anthropic. Others are the 200k tokens in `pi-session-learnings`, and what `pi-footer` hides from `pi-plan-limits`.
