import { createLoader } from "@adamhl8/pi-shared/load-data.ts"
import { parse as parseYaml } from "yaml"

export const loadYaml = createLoader(parseYaml)

export const loadText = createLoader((text) => text)
