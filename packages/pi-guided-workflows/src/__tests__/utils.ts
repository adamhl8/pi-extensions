import path from "node:path"

import type { Result } from "ts-explicit-errors"
import { isErr, messageChain } from "ts-explicit-errors"

import { loadWorkflowConfig } from "#workflows/config.ts"

export const unwrap = <T>(result: Result<T>): T => {
  if (isErr(result)) throw new Error(messageChain(result))
  return result
}

/** The config in `fixtures/workflow.yaml`. */
export const CONFIG = unwrap(await loadWorkflowConfig(path.join(import.meta.dir, "fixtures/workflow.yaml")))
