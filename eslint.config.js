import eslint from "@eslint/js";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist/**", "demo/dist/**", "node_modules/**"],
  },
  {
    files: ["**/*.js"],
    rules: eslint.configs.recommended.rules,
  },
  ...tseslint.configs.recommended,
  prettier,
);
