import { tsdownConfig } from "@adamhl8/configs"
import { defineConfig } from "tsdown"

const config = tsdownConfig({
  workspace: "packages/pi-*",
  platform: "node",
  dts: false,
  attw: false,
  // Fail when a package bundles anything else, because that belongs in its `dependencies`.
  deps: { onlyBundle: ["@adamhl8/pi-shared"] },
})

export default defineConfig(config)
