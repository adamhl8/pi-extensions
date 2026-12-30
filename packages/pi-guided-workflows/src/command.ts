import process from "node:process"

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent"
import type { Result } from "ts-explicit-errors"
import { isErr } from "ts-explicit-errors"

import { resume } from "#command/resume.ts"
import { start } from "#command/start.ts"
import { stop } from "#command/stop.ts"
import { suggestNames } from "#names.ts"
import type { WorkflowSession } from "#runs/attached-run.ts"
import { formatError } from "#utils.ts"

const USAGE = "Use /workflow start [workflow] [name], /workflow resume [name], or /workflow stop."
const WHITESPACE = /\s+/v

export interface Subcommand {
  handle: (session: WorkflowSession, words: string[]) => Promise<Result>
  /** Lists the names to suggest for the word after the subcommand, if it takes one. */
  listNames?: (projectDir: string) => Promise<string[]>
}

const SUBCOMMANDS = new Map<string, Subcommand>([
  ["start", start],
  ["resume", resume],
  ["stop", stop],
])

const completeArguments = async (text: string, projectDir: string) => {
  const [subcommandName = "", typedName, ...extraWords] = text.trimStart().split(WHITESPACE)
  if (typedName === undefined) {
    return suggestNames([...SUBCOMMANDS.keys()], subcommandName).map((name) => {
      const takesName = SUBCOMMANDS.get(name)?.listNames !== undefined
      const value = takesName ? `${name} ` : name
      return { value, label: name }
    })
  }

  const subcommand = SUBCOMMANDS.get(subcommandName)
  if (!subcommand?.listNames || extraWords.length > 0) return []
  const names = await subcommand.listNames(projectDir)
  // Put the subcommand in `value`, because Pi replaces everything after `/workflow` with it.
  return suggestNames(names, typedName).map((name) => ({ value: `${subcommandName} ${name}`, label: name }))
}

export const registerWorkflowCommand = (pi: ExtensionAPI, onDone: (ctx: ExtensionContext) => Promise<void>): void => {
  let projectDir = process.cwd()
  // Save `ctx.cwd`, because Pi gives `getArgumentCompletions` only the typed text.
  // `process.cwd()` is the wrong folder when the session belongs to another project.
  pi.on("session_start", (_event, ctx) => {
    projectDir = ctx.cwd
  })

  pi.registerCommand("workflow", {
    description: "Start, resume, or stop a workflow",
    getArgumentCompletions: async (text) => completeArguments(text, projectDir),
    handler: async (args, ctx) => {
      const [subcommandName = "", ...words] = args.trim().split(WHITESPACE)
      const subcommand = SUBCOMMANDS.get(subcommandName)
      if (!subcommand) {
        ctx.ui.notify(USAGE, "info")
        return
      }

      const result = await subcommand.handle({ pi, ctx }, words)
      if (isErr(result)) ctx.ui.notify(formatError(result), "error")
      await onDone(ctx)
    },
  })
}
