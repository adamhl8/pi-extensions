import type { ExtensionAPI } from "@earendil-works/pi-coding-agent"
import type { Result } from "ts-explicit-errors"
import { err, isErr, messageChain } from "ts-explicit-errors"

import type { ActiveRun, AttachedRun, WorkflowSession } from "#runs/attached-run.ts"
import { createAttachedRun, detachRun, isNamed, loadAttachedRun } from "#runs/attached-run.ts"
import { addItems, removeItem, renameItem } from "#runs/changes/items.ts"
import { addStage, finishRun, goToStage, removeStage } from "#runs/changes/stages.ts"
import type { Progress } from "#runs/progress.ts"
import type { UnfinishedRun } from "#runs/saved-runs.ts"
import { deleteRun, saveProgress } from "#runs/saved-runs.ts"
import type { WorkflowCall } from "#tool/call.ts"
import { parametersSchema, parseCall } from "#tool/call.ts"
import { formatStageList } from "#tool/stage-list.ts"
import {
  formatChangeResult,
  formatFinishResult,
  formatGoResult,
  formatNameResult,
  TOOL_DESCRIPTION,
} from "#tool/text.ts"
import { formatError, joinLines, joinParagraphs } from "#utils.ts"
import { loadWorkflow } from "#workflows/files.ts"

const TOOL_NAME = "guided-workflows"

type WorkflowChange = Exclude<WorkflowCall, { action: "name" | "list" }>

const changeProgress = async (run: UnfinishedRun, change: WorkflowChange): Promise<Result<Progress>> => {
  const { workflow, progress } = run
  if (change.action === "go") return goToStage(progress, change)
  if (change.action === "rename") return renameItem(progress, change)
  if (change.action === "finish") return finishRun(progress, change)
  if (change.action === "remove")
    return "item" in change ? removeItem(progress, change.item) : removeStage(progress, change.stage)

  const config = await loadWorkflow(workflow)
  if (isErr(config)) return config
  return change.action === "add-items" ? addItems(progress, change, config) : addStage(progress, change, config)
}

const nameRun = async (session: WorkflowSession, run: ActiveRun, name: string): Promise<Result<string>> => {
  if (isNamed(run)) return err(`the run is already named '${run.name}', and a name is final`, undefined)
  const { workflow, progress } = run
  const createResult = await createAttachedRun(session, { name, workflow, progress })
  if (isErr(createResult)) return createResult
  return formatNameResult(name)
}

const handleCall = async (session: WorkflowSession, call: WorkflowCall): Promise<Result<string>> => {
  const { pi, ctx } = session
  const run = await loadAttachedRun(ctx)
  if (isErr(run)) return run
  if (!run) return err("this session isn't on an unfinished run anymore", undefined)
  const stageList = formatStageList(run.progress)
  if (call.action === "list") return stageList
  if (call.action === "name") return nameRun(session, run, call.name)
  if (!isNamed(run)) return err("the run doesn't have a name yet, name it first", undefined)
  const { name, workflow, dir, currentStage } = run

  const progress = await changeProgress(run, call)
  if (isErr(progress))
    return err(joinParagraphs(messageChain(progress), joinLines("The stages are:", stageList)), undefined)
  const saveResult = await saveProgress(dir, { workflow, progress })
  if (isErr(saveResult)) return saveResult

  if (call.action === "go") return formatGoResult(call, currentStage.label)
  if (call.action === "finish") {
    // Take the session off the run, because its folder can be deleted now.
    detachRun(pi)
    if (call.folder === "delete") {
      const deleteResult = await deleteRun(dir)
      if (isErr(deleteResult)) return err(`finished '${name}', but its folder is still there`, deleteResult)
    }
    return formatFinishResult(call, name)
  }
  return formatChangeResult(call, progress)
}

export const registerWorkflowTool = (pi: ExtensionAPI): void => {
  pi.registerTool({
    name: TOOL_NAME,
    label: "Guided workflows",
    description: TOOL_DESCRIPTION,
    parameters: parametersSchema.toJsonSchema(),
    exposure: "model-only",
    defaultActive: false,
    // Run every call in a reply in order, because one can rely on the numbers from the one before it.
    executionMode: "sequential",
    // oxlint-disable-next-line max-params - Pi passes them in this order
    execute: async (_id, params, _signal, _onUpdate, ctx) => {
      const call = parseCall(params)
      // Leave the message's first letter alone, because it can be the name of a parameter.
      if (isErr(call)) throw new Error(messageChain(call))
      const message = await handleCall({ pi, ctx }, call)
      if (isErr(message)) throw new Error(formatError(message))
      return { content: [{ type: "text", text: message }], details: undefined }
    },
  })
}

/** Gives the agent the `guided-workflows` tool only while the session is on a run, even one that can't be loaded. */
export const syncWorkflowTool = (pi: ExtensionAPI, run: AttachedRun): void => {
  const isAttached = run !== undefined
  const activeTools = pi.getActiveTools()
  if (activeTools.includes(TOOL_NAME) === isAttached) return

  const otherTools = activeTools.filter((name) => name !== TOOL_NAME)
  pi.setActiveTools(isAttached ? [...otherTools, TOOL_NAME] : otherTools)
}
