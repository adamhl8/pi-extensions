import { upperFirst } from "es-toolkit"
import { messageChain } from "ts-explicit-errors"

export const formatError = (error: Error): string => upperFirst(messageChain(error))

/** A piece of a text. An empty one is left out, so a condition can go right where its text would be. */
type Part = string | false | undefined

export const joinLines = (...lines: Part[]): string => lines.filter(Boolean).join("\n")

export const joinParagraphs = (...paragraphs: Part[]): string => paragraphs.filter(Boolean).join("\n\n")
