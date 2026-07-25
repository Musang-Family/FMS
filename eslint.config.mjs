import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Custom rules untuk standarisasi proyek FMS
  {
    rules: {
      // 1. Deteksi impor & variabel tak terpakai
      "no-unused-vars": "off", // Dimatikan agar aturan TS di bawah yang menangani
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],

      // 2. Beri peringatan jika terdapat console.log yang tertinggal
      "no-console": [
        "warn",
        {
          allow: ["warn", "error", "info"],
        },
      ],

      // 3. Proteksi siklus dependensi React Hooks
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      "@typescript-eslint/no-explicit-any": "off",
    },
  },

  // Mengabaikan direktori build secara global
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "prisma/migrations/**", // Abaikan file migrasi SQL otomatis
  ]),
]);

export default eslintConfig;
