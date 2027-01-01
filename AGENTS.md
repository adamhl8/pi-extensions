# AGENTS.md

The repo follows `~/dev/adamhl8/ts-repo-spec.md`, except where this file says otherwise.

## Structure

- **Each extension is its own package in `packages/`,** with its own version, changelog, README, and license. The folder is named after the package, without the scope.
- **Leave a package unscoped only when other people would use it as it is.** The ones built around my own setup are scoped to `@adamhl8`.
- **`packages/shared` is never published.** tsdown copies what an extension uses into that extension's `dist/`. List it under `devDependencies`, because users can't install it.
- **Shared code can only use dependencies that every extension importing it also has.** Anything else would be bundled, and `onlyBundle` in `tsdown.config.ts` fails the build. That's why `loadYaml` is in `pi-guided-workflows` and not in `shared`.
- **Pi's own packages go in `peerDependencies` with `"*"`,** because Pi supplies them. A second copy breaks things.
- **The root `package.json` holds only the dev tools.** A package lists everything its own code imports.
- **`src/index.ts` is what Pi loads, and exports only the extension.** Code that a test needs goes in its own module.

## Tooling

- **The README of `@adamhl8/configs` covers how the tools and releases work in a monorepo.** Release packages by their full names, like `bunx bask release @adamhl8/pi-footer`.
- **A commit in `packages/shared` counts as a change to every package that lists it,** even `pi-chat-divider`, which only uses it in tests.
- **Pi shows a package's `CHANGELOG.md` after an update,** so it has to be in `files`, and its headings have to look like `## [1.2.0]`.
- **The packages ship built `dist/`, not TypeScript source,** so that `shared` doesn't have to be published. Both load equally fast in Pi.
- **Bun workspaces are enough.** We decided against Turborepo and Changesets, because builds take milliseconds and `git-cliff` can version each package.

## Testing

- **Test an extension in a real Pi with the helpers in `packages/shared/src/__tests__`.** `openPi` shows what Pi draws, and a scripted model stands in for the real one.
- **A test file that starts a real Pi calls `setDefaultTimeout(PI_TEST_TIMEOUT_MS)`.** Bun's 5 seconds aren't enough in CI. Each file needs its own call, because `bunfig.toml` has no setting for it, and a call in a preload only reaches the first file.
- **Load an extension's source with `pi -ne -e ./packages/<name>/src/index.ts`.** Without `-ne`, the installed copy loads too.

## Extensions

- **`pi-dictation-cleanup`: give the model only names, never the agent's instructions or the conversation.** With those, it answers the dictation as if it were the agent.
- **`pi-guided-workflows` guides the agent and never enforces the stages.** Add checks only if the agent often moves on without asking.
- **Use the full name `guided-workflows` where it sits next to other extensions' names,** like folders, the tool, message types, session entries, and widgets. Say just "workflow" where the context makes it clear, like in the agent's texts, notifications, and code. The command is `/workflow` because people type it.
- **`pi-guided-workflows` keeps the wording the agent gets in `agent-messages/text.ts` and `tool/text.ts`.** Work out the facts somewhere else and pass them in, so each text reads top to bottom like the agent sees it. Errors are the exception: they stay next to the check that returns them.
- **`pi-session-learnings` shows its checklist from a `tool_result` handler,** which waits for the picks and hands them to Pi as the subagent's result. It doesn't use `ask_user_question`, because that dialog draws every description in gray and needs two to four options per question.
- **`pi-footer` exists because `pi-context-bar` can't wrap.** Look at that package again once it can. Its license notice has to stay in `packages/pi-footer/LICENSE`.
