import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts", "<rootDir>/src/**/*.test.ts"],
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: "tsconfig.json",
        diagnostics: false,
        astTransformers: {
          before: [
            {
              path: "node_modules/ts-jest-mock-import-meta",
              options: {
                metaObjectReplacement: {
                  env: {
                    VITE_BASE_BE: "https://demo.api.viec60s.vn/",
                    VITE_CDN_BASE_URL: "https://demo.cdn.viec60s.vn",
                    VITE_WSS_URL: "wss://demo.api.viec60s.vn/ws",
                    VITE_CLIENT_ID: "viec24-app"
                  }
                }
              }
            }
          ]
        }
      }
    ]
  },
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^lodash-es$": "lodash",
    "^lodash-es/(.*)$": "lodash/$1"
  },

  // Collect the percentage of code covered by test
  collectCoverage: true,
  collectCoverageFrom: ["src/**/*.ts", "src/**/*.tsx"],
  coverageReporters: ["text-summary"],
};

export default config;
