//  @ts-check

import { tanstackConfig } from "@tanstack/eslint-config"

export default [
  { ignores: ["**/.output/**"] },
  ...tanstackConfig,
  {
    // Query keys must come from the shared helper. See docs/query-keys.md.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Property[key.name='queryKey'] > ArrayExpression",
          message:
            "Build query keys with the helper in @/shared/lib/query-keys instead of an array literal. See docs/query-keys.md.",
        },
      ],
    },
  },
  { ignores: ["**/.output/**", "public/sw.js"] },
  ...tanstackConfig,
]
