//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"

export default [
  { ignores: ["**/.output/**", "public/sw.js"] },
  ...tanstackConfig,
]
