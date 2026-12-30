import type { ContextEvent, ExtensionContext } from "@earendil-works/pi-coding-agent"
import { isErr } from "ts-explicit-errors"

import { findStageDetails } from "#agent-messages/stage-details.ts"
import { formatErrorMessage, formatPromptMessage, formatStageMessage, STOP_MESSAGE } from "#agent-messages/text.ts"
import type { WorkflowSession } from "#runs/attached-run.ts"
import { loadAttachedRun } from "#runs/attached-run.ts"
import { loadWorkflow } from "#workflows/files.ts"

/** A message that tells the agent about the run. Pi shows the `customType` as its label. */
interface AgentMessage {
  customType: "guided-workflows-prompt" | "guided-workflows-stage" | "guided-workflows-stop"
  content: string
}

/** Takes the place of the stage's message, so the agent can tell the user what's wrong. */
const buildErrorMessage = (error: Error): AgentMessage => ({
  customType: "guided-workflows-stage",
  content: formatErrorMessage(error),
})

const buildNeededMessages = async (session: WorkflowSession): Promise<AgentMessage[]> => {
  const { pi, ctx } = session
  const run = await loadAttachedRun(ctx)
  if (!run) return [{ customType: "guided-workflows-stop", content: STOP_MESSAGE }]
  if (isErr(run)) return [buildErrorMessage(run)]
  const { workflow } = run
  const config = await loadWorkflow(workflow)
  if (isErr(config)) return [buildErrorMessage(config)]

  const stageDetails = findStageDetails(run, config, pi.getCommands())
  const stageMessage: AgentMessage = { customType: "guided-workflows-stage", content: formatStageMessage(stageDetails) }
  if (config.prompt === undefined) return [stageMessage]
  return [
    { customType: "guided-workflows-prompt", content: formatPromptMessage(workflow, config.prompt) },
    stageMessage,
  ]
}

/** Looks at the whole branch, because a summary can still have the instructions from before a compaction. */
const needsStopMessage = (ctx: ExtensionContext): boolean => {
  const lastType = ctx.sessionManager
    .getBranch()
    .flatMap((entry) => (entry.type === "custom_message" ? [entry.customType] : []))
    .findLast((customType) => customType.startsWith("guided-workflows-"))
  return lastType !== undefined && lastType !== "guided-workflows-stop"
}

/** Finds the needed messages that differ from the newest one of their kind. One before the last stop doesn't count. */
const listMissingMessages = async (session: WorkflowSession): Promise<AgentMessage[]> => {
  const { ctx } = session
  const neededMessages = await buildNeededMessages(session)
  const { messages } = ctx.sessionManager.buildSessionProjection()
  const customMessages = messages.filter((message) => message.role === "custom")
  const stopIndex = customMessages.findLastIndex(({ customType }) => customType === "guided-workflows-stop")
  const activeMessages = customMessages.slice(stopIndex + 1)

  return neededMessages.filter(({ customType, content }) => {
    if (customType === "guided-workflows-stop") return needsStopMessage(ctx)
    return activeMessages.findLast((message) => message.customType === customType)?.content !== content
  })
}

export const saveMissingMessages = async (session: WorkflowSession): Promise<void> => {
  const missingMessages = await listMissingMessages(session)
  for (const message of missingMessages) session.pi.sendMessage({ ...message, display: true }, { triggerTurn: false })
}

type Messages = ContextEvent["messages"]

export const addMissingMessages = async (session: WorkflowSession, messages: Messages): Promise<Messages> => {
  const missingMessages = await listMissingMessages(session)
  const timestamp = Date.now()
  const addedMessages = missingMessages.map(({ customType, content }): Messages[number] => ({
    role: "custom",
    customType,
    content,
    display: true,
    timestamp,
  }))
  return [...messages, ...addedMessages]
}
