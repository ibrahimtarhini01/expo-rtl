/**
 * Jest config. Babel is configured inline (not via a root babel.config.js)
 * so react-native-builder-bob's build keeps using its own preset.
 */
const rnPreset = require("react-native/jest-preset");

/** @type {import('jest').Config} */
module.exports = {
  preset: "react-native",
  roots: ["<rootDir>/test"],
  transform: {
    ...rnPreset.transform,
    "^.+\\.(js|ts|tsx)$": [
      "babel-jest",
      { presets: ["module:@react-native/babel-preset"] },
    ],
  },
  // Let Babel transform the ESM-only peer packages we exercise in tests.
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|uniwind)/)",
  ],
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
};
