import type { Result } from "ts-explicit-errors"
import { isErr } from "ts-explicit-errors"

import type { Subcommand } from "#command.ts"
import type { ActiveRun } from "#runs/attached-run.ts"
import { detachRun, isNamed, loadAttachedRun } from "#runs/attached-run.ts"

const formatStopped = (run: Result<ActiveRun>): string => {
  if (isErr(run)) return "Stopped the run."
  if (isNamed(run)) return `Stopped ${run.name}.`
  return `Stopped ${run.workflow}. The run had no name, so there's nothing to resume.`
}

export const stop: Subcommand = {
  handle: async (session): Promise<Result> => {
    const { pi, ctx } = session
    const run = await loadAttachedRun(ctx)
    if (!run) {
      ctx.ui.notify("This session isn't on a workflow run.", "info")
      return
    }

    // Stop one that can't be loaded too, so it can't get in the way.
    detachRun(pi)
    ctx.ui.notify(formatStopped(run), "info")
  },
  listNames: () => [],
}
