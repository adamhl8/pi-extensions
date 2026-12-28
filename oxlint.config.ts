import { oxlintConfig } from "@adamhl8/configs"
import { defineConfig } from "oxlint"

const baseConfig = oxlintConfig()
const bunRules = Object.keys(baseConfig.rules).filter((rule) => rule.startsWith("bunisms/"))

const config = oxlintConfig({
  overrides: [
    // Pi loads the default export of an extension.
    { files: ["packages/pi-*/src/index.ts"], rules: { "import/no-default-export": "off" } },
    // Pi runs extensions under Node. The base only turns these off in a root `src/`.
    {
      files: ["packages/*/src/**"],
      excludeFiles: ["**/__tests__/**"],
      rules: Object.fromEntries(bunRules.map((rule) => [rule, "off"])),
    },
  ],
})

export default defineConfig(config)
