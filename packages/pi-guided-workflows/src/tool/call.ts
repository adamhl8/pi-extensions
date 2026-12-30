import type { ArkError } from "arktype"
import { scope, type } from "arktype"
import type { Result } from "ts-explicit-errors"
import { err } from "ts-explicit-errors"

const { newItem: newItemSchema } = scope({
  newItem: { "+": "reject", title: "string.nonblank", "items?": "newItem[]" },
}).export()

// Describe every field in one flat object, because Anthropic's API refuses a union here.
export const parametersSchema = type({
  "+": "reject",
  action: "'name' | 'go' | 'add-items' | 'rename' | 'add-stage' | 'remove' | 'list' | 'finish'",
  "name?": "string",
  "stage?": "string",
  "skipped?": "boolean",
  "item?": "string",
  "title?": "string",
  "items?": newItemSchema.array(),
  "prompt?": "string",
  "in?": "string",
  "before?": "string",
  "after?": "string",
  "folder?": "'keep' | 'delete'",
})

const POSITION_FIELDS = { "in?": "string", "before?": "string", "after?": "string" } as const

export type WorkflowCall = typeof callSchema.infer

const callSchema = type({ "+": "reject", action: "'name'", name: "string" })
  .or({ "+": "reject", action: "'go'", stage: "string", "skipped?": "boolean" })
  .or({
    "+": "reject",
    action: "'add-items'",
    items: newItemSchema.array().atLeastLength(1),
    ...POSITION_FIELDS,
  })
  .or({ "+": "reject", action: "'rename'", item: "string", title: "string.nonblank" })
  .or({
    "+": "reject",
    action: "'add-stage'",
    stage: "string.nonblank",
    "prompt?": "string.nonblank",
    ...POSITION_FIELDS,
  })
  .or({ "+": "reject", action: "'remove'", stage: "string" })
  .or({ "+": "reject", action: "'remove'", item: "string" })
  .or({ "+": "reject", action: "'list'" })
  .or({ "+": "reject", action: "'finish'", folder: "'keep' | 'delete'", "skipped?": "boolean" })
  .narrow((call, ctx) => {
    if (call.action !== "add-items" && call.action !== "add-stage") return true
    const places = [call.in, call.before, call.after].filter((place) => place !== undefined)
    return places.length <= 1 || ctx.reject({ message: "only one of `in`, `before`, and `after` can be set" })
  })

const actionSchema = type({ action: "string" })

const formatProblem = (problem: ArkError, input: unknown): string => {
  const { code, propString, message } = problem
  // Replace ArkType's "must be removed", because the agent could take it for the `remove` action.
  if (code === "undeclared") return `\`${actionSchema.assert(input).action}\` doesn't take \`${propString}\``
  // Only `remove` has two shapes, so only its calls can fail as a union.
  if (code === "union") return "`remove` needs either `stage` or `item`"
  return `${propString} ${message}`.trim()
}

export const parseCall = (input: unknown): Result<WorkflowCall> => {
  const call = callSchema(input)
  if (!(call instanceof type.errors)) return call
  const problems = Array.from(call, (problem) => formatProblem(problem, input))
  return err(problems.join("\n"), undefined)
}
