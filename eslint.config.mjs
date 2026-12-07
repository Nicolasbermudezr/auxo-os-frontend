import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // XSS: prohibido inyectar HTML sin escapar.
      "react/no-danger": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "MemberExpression[property.name='localStorage']", message: "No usar localStorage para datos de sesión." },
        { selector: "MemberExpression[property.name='innerHTML']", message: "No usar innerHTML." },
      ],
    },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
];

export default config;
