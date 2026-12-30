import type { ExtensionContext } from "@earendil-works/pi-coding-agent"
import type { Result } from "ts-explicit-errors"
import { err, isErr } from "ts-explicit-errors"

import type { Subcommand } from "#command.ts"
import { warnAboutMissingInstructions } from "#command/missing-instructions.ts"
import { findName } from "#names.ts"
import { attachRun } from "#runs/attached-run.ts"
import type { UnfinishedRun } from "#runs/saved-runs.ts"
import { isUnfinished, listRunNames, loadRun, loadUnfinishedRuns } from "#runs/saved-runs.ts"
import { formatError } from "#utils.ts"
import { loadWorkflow } from "#workflows/files.ts"

const findNamedRun = async (ctx: ExtensionContext, name: string): Promise<Result<UnfinishedRun>> => {
  const runNames = await listRunNames(ctx.cwd)
  const savedName = findName(runNames, name)
  if (savedName === undefined) return err(`there's no run named '${name}' here`, undefined)

  const run = await loadRun(ctx.cwd, savedName)
  if (isErr(run)) return run
  if (!isUnfinished(run)) return err(`'${savedName}' is already finished`, undefined)
  return run
}

const chooseRun = async (ctx: ExtensionContext): Promise<UnfinishedRun | undefined> => {
  const { values: runs, errors = [] } = await loadUnfinishedRuns(ctx.cwd)
  for (const error of errors) ctx.ui.notify(formatError(error), "warning")
  if (runs.length === 0 && errors.length === 0)
    ctx.ui.notify("There's no unfinished run here. Use /workflow start to start one.", "info")
  if (runs.length <= 1) return runs[0]

  const choices = runs.map(({ name, workflow, currentStage }) => `${name} (${workflow}, ${currentStage.label})`)
  const choice = await ctx.ui.select("Which run?", choices)
  return runs.find((_run, index) => choices[index] === choice)
}

const listUnfinishedRunNames = async (projectDir: string): Promise<string[]> => {
  const { values: runs } = await loadUnfinishedRuns(projectDir)
  return runs.map(({ name }) => name)
}

export const resume: Subcommand = {
  handle: async (session, words): Promise<Result> => {
    const { pi, ctx } = session
    const run = words.length === 0 ? await chooseRun(ctx) : await findNamedRun(ctx, words.join(" "))
    if (isErr(run)) return run
    if (!run) return
    const config = await loadWorkflow(run.workflow)
    if (isErr(config)) return config

    attachRun(pi, { name: run.name })
    warnAboutMissingInstructions(session, run.workflow, config)
    ctx.ui.notify(`Resumed ${run.name} at ${run.currentStage.label}.`, "info")
  },
  listNames: listUnfinishedRunNames,
}
