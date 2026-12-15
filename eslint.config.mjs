import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
export default [
  ...next,
  ...ts,
  {
    ignores: [
      ".next/**",
      "coverage/**",
      "test-results/**",
      "public/**",
      "next-env.d.ts",
    ],
  },
];
