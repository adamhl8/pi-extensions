import type { SessionEntry } from "@earendil-works/pi-coding-agent"
import { parseSkillBlock } from "@earendil-works/pi-coding-agent"

import { isPicksResult } from "#instructions.ts"

/** The type of the hidden message that starts a `/learn`, and marks where the next one starts. */
export const LEARN_MESSAGE_TYPE = "learn"

const isLearnMessage = (entry: SessionEntry) =>
  entry.type === "custom_message" && entry.customType === LEARN_MESSAGE_TYPE

const isUserMessage = (entry: SessionEntry) => entry.type === "message" && entry.message.role === "user"

export const findLastStopReason = (entries: SessionEntry[]) => {
  const stopReasons = entries.flatMap((entry) =>
    entry.type === "message" && entry.message.role === "assistant" ? [entry.message.stopReason] : [],
  )
  return stopReasons.at(-1)
}

/** Finds the last `/learn` that ran, or -1. One that failed doesn't count, so the next one covers the same work. */
const findLastLearn = (entries: SessionEntry[]) =>
  entries.findLastIndex((entry, index) => {
    if (!isLearnMessage(entry)) return false
    const laterEntries = entries.slice(index + 1)
    const nextUserIndex = laterEntries.findIndex(isUserMessage)
    const learnRun = nextUserIndex === -1 ? laterEntries : laterEntries.slice(0, nextUserIndex)
    const stopReason = findLastStopReason(learnRun)
    return stopReason !== undefined && stopReason !== "error"
  })

/**
 * Adds up how much the context has grown since the last `/learn`. Compaction shrinks the context, so the first reply
 * after one only sets the size to measure from.
 */
export const countNewTokens = (entries: SessionEntry[]): number => {
  const lastLearnIndex = findLastLearn(entries)
  let newTokens = 0
  let contextSize: number | undefined
  for (const [index, entry] of entries.entries()) {
    if (index === lastLearnIndex) newTokens = 0
    if (entry.type === "compaction") contextSize = undefined
    if (entry.type !== "message" || entry.message.role !== "assistant") continue

    // A reply that failed or was stopped early can report no tokens.
    const { totalTokens } = entry.message.usage
    if (totalTokens === 0) continue
    newTokens += Math.max(0, totalTokens - (contextSize ?? totalTokens))
    contextSize = totalTokens
  }
  return newTokens
}

const toText = (content: string | readonly { type: string; text?: string }[]) => {
  if (typeof content === "string") return content
  return content.flatMap((block) => (block.type === "text" && block.text ? [block.text] : [])).join("\n")
}

/** Swaps the skill text that Pi puts in a message for the command that loaded it. */
const collapseSkill = (text: string) => {
  const skill = parseSkillBlock(text)
  return skill ? `/skill:${skill.name} ${skill.userMessage ?? ""}`.trim() : text
}

const toTagged = (tag: string, text: string) => (text.trim() ? [`<${tag}>\n${text.trim()}\n</${tag}>`] : [])

const formatEntry = (entry: SessionEntry): string[] => {
  if (entry.type !== "message") return []
  const { message } = entry
  if (message.role === "user") return toTagged("developer", collapseSkill(toText(message.content)))
  if (message.role === "assistant") return toTagged("agent", toText(message.content))
  if (message.role !== "toolResult") return []

  const text = toText(message.content)
  const isAnswer = message.toolName === "ask_user_question" || (message.toolName === "subagent" && isPicksResult(text))
  return isAnswer ? toTagged("developer-answers", text) : []
}

/**
 * Builds the text of the conversation since the last `/learn`, without tool output. It's empty when the developer
 * hasn't said anything since.
 */
export const buildConversation = (entries: SessionEntry[]): string => {
  const newEntries = entries.slice(findLastLearn(entries) + 1)
  if (!newEntries.some(isUserMessage)) return ""
  return newEntries.flatMap(formatEntry).join("\n\n")
}
