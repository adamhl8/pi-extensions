import { knipConfig } from "@adamhl8/configs"

const config = knipConfig(
  {
    workspaces: {
      ".": {},
      // Repeat the base's `project`, because knip ignores the top-level one in a repo with workspaces.
      "packages/*": { project: ["**/*!", "!**/__tests__/**!", "!**/fixtures/**", "!**/fixture/**"] },
    },
  },
  // Clear the top-level one, because knip hints to remove it.
  { project: [] },
)

export default config
