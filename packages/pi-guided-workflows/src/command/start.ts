import type { ExtensionContext } from "@earendil-works/pi-coding-agent"
import type { Result } from "ts-explicit-errors"
import { err, isErr } from "ts-explicit-errors"

import type { Subcommand } from "#command.ts"
import { warnAboutMissingInstructions } from "#command/missing-instructions.ts"
import { findName } from "#names.ts"
import type { WorkflowSession } from "#runs/attached-run.ts"
import { attachRun, createAttachedRun, getAttachment } from "#runs/attached-run.ts"
import { startProgress } from "#runs/new-stages.ts"
import type { NewRun } from "#runs/saved-runs.ts"
import { getWorkflowsDir, listWorkflowNames, loadWorkflow } from "#workflows/files.ts"

const chooseWorkflow = async (ctx: ExtensionContext, workflowNames: string[]): Promise<string | undefined> => {
  if (workflowNames.length <= 1) return workflowNames[0]
  return ctx.ui.select("Which workflow?", workflowNames)
}

const findWorkflow = (workflowNames: string[], typedName: string): Result<string> => {
  const workflow = findName(workflowNames, typedName)
  if (workflow !== undefined) return workflow
  return err(`there's no workflow named '${typedName}', use one of these: ${workflowNames.join(", ")}`, undefined)
}

const startNamedRun = async (session: WorkflowSession, newRun: NewRun): Promise<Result<string>> => {
  const createResult = await createAttachedRun(session, newRun)
  if (isErr(createResult)) return createResult
  return `Started ${newRun.name}.`
}

const startUnnamedRun = (session: WorkflowSession, workflow: string): Result<string> => {
  const { pi, ctx } = session
  const attachment = getAttachment(ctx)
  // Refuse a second one, because the agent gets the same messages for both and can't tell them apart.
  if (attachment && "workflow" in attachment && attachment.workflow === workflow) {
    const hint = `use /workflow start ${workflow} <name> to name it`
    return err(`this session is already on a run of '${workflow}' without a name, ${hint}`, undefined)
  }

  attachRun(pi, { workflow })
  return `Started ${workflow}. The run doesn't have a name yet.`
}

export const start: Subcommand = {
  handle: async (session, words): Promise<Result> => {
    const { ctx } = session
    const [typedWorkflow, ...nameWords] = words
    const workflowNames = await listWorkflowNames()
    if (workflowNames.length === 0)
      return err(`there are no workflows, add one as a .yaml file in '${getWorkflowsDir()}'`, undefined)
    const workflow =
      typedWorkflow === undefined
        ? await chooseWorkflow(ctx, workflowNames)
        : findWorkflow(workflowNames, typedWorkflow)
    if (isErr(workflow)) return workflow
    if (workflow === undefined) return
    const config = await loadWorkflow(workflow)
    if (isErr(config)) return config

    const name = nameWords.join(" ")
    const progress = startProgress(config)
    const message =
      name === "" ? startUnnamedRun(session, workflow) : await startNamedRun(session, { name, workflow, progress })
    if (isErr(message)) return message
    warnAboutMissingInstructions(session, workflow, config)
    ctx.ui.notify(message, "info")
  },
  listNames: listWorkflowNames,
}
