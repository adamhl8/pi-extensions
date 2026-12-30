import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent"

import { addMissingMessages, saveMissingMessages } from "#agent-messages.ts"
import { registerWorkflowCommand } from "#command.ts"
import { reopenSuggestions } from "#command/reopen-suggestions.ts"
import { createDisplay } from "#display.ts"
import { loadAttachedRun } from "#runs/attached-run.ts"
import { registerWorkflowTool, syncWorkflowTool } from "#tool.ts"

const guidedWorkflowsExtension = (pi: ExtensionAPI) => {
  const display = createDisplay()

  const updateToolAndDisplay = async (ctx: ExtensionContext) => {
    const run = await loadAttachedRun(ctx)
    syncWorkflowTool(pi, run)
    display.update(run)
  }

  registerWorkflowTool(pi)
  registerWorkflowCommand(pi, async (ctx) => {
    await updateToolAndDisplay(ctx)
    // Add the messages now, because compacting right after a stop would leave nothing that says it stopped.
    // During a reply, `turn_end` adds them.
    if (ctx.isIdle()) await saveMissingMessages({ pi, ctx })
  })

  pi.on("session_start", async (_event, ctx) => {
    // Set the widget only once per session, because Pi moves it below the others each time it's set.
    ctx.ui.setWidget("guided-workflows", (tui, theme) => {
      reopenSuggestions(ctx, tui)
      return display.createWidget(tui, theme)
    })
    await updateToolAndDisplay(ctx)
  })
  pi.on("session_tree", async (_event, ctx) => {
    await updateToolAndDisplay(ctx)
  })
  pi.on("before_agent_start", async (_event, ctx) => {
    await updateToolAndDisplay(ctx)
    await saveMissingMessages({ pi, ctx })
  })
  pi.on("turn_end", async (_event, ctx) => {
    await updateToolAndDisplay(ctx)
    await saveMissingMessages({ pi, ctx })
  })
  // Cover a compaction in the middle of a reply. Leave saving to `turn_end`, because Pi would only save it after the
  // response, and `turn_end` would add it a second time.
  pi.on("context", async ({ messages }, ctx) => ({ messages: await addMissingMessages({ pi, ctx }, messages) }))
}

export default guidedWorkflowsExtension
