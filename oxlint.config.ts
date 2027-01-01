import { oxlintConfig } from "@adamhl8/configs"
import { defineConfig } from "oxlint"

const config = oxlintConfig({
  overrides: [
    // Pi loads the default export of an extension.
    { files: ["packages/pi-*/src/index.ts"], rules: { "import/no-default-export": "off" } },
  ],
})

export default defineConfig(config)
