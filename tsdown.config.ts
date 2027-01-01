import { tsdownConfig } from "@adamhl8/configs"
import { defineConfig } from "tsdown"

const config = tsdownConfig({
  workspace: ["packages/*", "!packages/shared"],
  platform: "node",
  dts: false,
  attw: false,
  // Fail when a package bundles anything from npm, because that belongs in its `dependencies`.
  deps: { onlyBundle: [] },
})

export default defineConfig(config)
