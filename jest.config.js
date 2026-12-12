/** @type {import('jest').Config} */
module.exports = {
  // react-native no longer ships its Jest preset; it is a package of its own.
  preset: "@react-native/jest-preset",
  roots: ["<rootDir>/test"],
  // Jest merges this with the preset's transform map; only the Babel preset
  // for TS/JS sources is overridden, so no root babel.config.js is needed.
  transform: {
    "^.+\\.(js|ts|tsx)$": [
      "babel-jest",
      { presets: ["module:@react-native/babel-preset"] },
    ],
  },
  restoreMocks: true,
};
