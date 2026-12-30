import type { WorkflowSession } from "#runs/attached-run.ts"
import type { WorkflowConfig } from "#workflows/config.ts"
import { listStages } from "#workflows/config.ts"
import { findInstructions } from "#workflows/instructions.ts"

export const warnAboutMissingInstructions = (
  session: WorkflowSession,
  workflow: string,
  config: WorkflowConfig,
): void => {
  const { pi, ctx } = session
  const commands = pi.getCommands()
  const missingInstructions = listStages(config.stages).flatMap((stage) =>
    stage.use.flatMap((use) => {
      const { name, path } = findInstructions(use, commands)
      return path === undefined ? [`${name} (${stage.name})`] : []
    }),
  )
  if (missingInstructions.length === 0) return
  ctx.ui.notify(
    `Pi doesn't have these skills and prompts from ${workflow}.yaml: ${missingInstructions.join(", ")}`,
    "warning",
  )
}
