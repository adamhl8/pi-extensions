import { glob } from "node:fs/promises"
import path from "node:path"

import { getAgentDir } from "@earendil-works/pi-coding-agent"
import type { Result } from "ts-explicit-errors"

import { isValidName } from "#names.ts"
import type { WorkflowConfig } from "#workflows/config.ts"
import { loadWorkflowConfig } from "#workflows/config.ts"

const FILE_NAME_ENDING = ".yaml"

export const getWorkflowsDir = (): string => path.join(getAgentDir(), "guided-workflows")

export const listWorkflowNames = async (): Promise<string[]> => {
  const fileNames = await Array.fromAsync(glob(`*${FILE_NAME_ENDING}`, { cwd: getWorkflowsDir() }))
  const names = fileNames.map((fileName) => path.basename(fileName, FILE_NAME_ENDING))
  return names.filter((name) => isValidName(name)).toSorted()
}

export const loadWorkflow = async (name: string): Promise<Result<WorkflowConfig>> =>
  loadWorkflowConfig(path.join(getWorkflowsDir(), `${name}${FILE_NAME_ENDING}`))
