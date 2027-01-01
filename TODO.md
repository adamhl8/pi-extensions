# TODO

What's left to get these extensions published and into `~/homelab`. Work through it in order, and delete each item once it's done. Move anything a later session needs to know into `AGENTS.md`. Delete this file when it's empty.

The extensions were copied from `~/homelab/hosts/macbook/files/pi/extensions` at commit `f86da7e`. That folder is now `hosts/macbook/pi/extensions`. Until `homelab` switches over, it still runs its own copies, so **change an extension only here**.

## 1. Publish

Releases use a package's full name, like `@adamhl8/pi-footer`, and so do the tags, like `@adamhl8/pi-footer@0.1.0`. Every first version is `0.1.0`, with only "Initial release" in the changelog.

Pull before each release, because the command checks the local commits and tags. `NPM_CI_TOKEN` can create new packages. The unscoped names were free on 2026-12-28, but nothing holds them until then.

- [ ] Publish one package first, because no monorepo release has run from start to finish yet. Check its npm page, tag, GitHub release, and changelog, and that CI still passes after the release commit.

  ```sh
  bunx bask release @adamhl8/pi-notify
  ```

- [ ] Publish the other five. If one fails, the ones after it aren't released. Pull, and run it again with the names that are left.

  ```sh
  bunx bask release pi-chat-divider pi-dictation-cleanup pi-guided-workflows @adamhl8/pi-footer @adamhl8/pi-session-learnings
  ```

- [ ] Check that Pi shows a package's changelog after its first update.

## 2. Switch `~/homelab` over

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

- [ ] Add monorepos to `~/dev/adamhl8/ts-repo-spec.md`. The README of `configs` covers how they work.
- [ ] Add images or GIFs to the READMEs. Pi's package gallery can show one too, through `pi.image` in `package.json`.
- [ ] Turn hard-coded choices into settings. Start with the model in `pi-dictation-cleanup`, because the extension does nothing useful without Anthropic. Others are the 200k tokens in `pi-session-learnings`, and what `pi-footer` hides from `pi-plan-limits`.
