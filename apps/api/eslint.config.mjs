import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: {
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 16,
          allowDefaultProject: [
            "*.config.ts",
            "scripts/*.ts",
            "src/*.test.ts",
            "src/domain/*.test.ts",
          ],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
);
