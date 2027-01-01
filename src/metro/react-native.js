/**
 * What `import ... from "react-native"` resolves to in an app that uses
 * `withExpoRTL` (see ./index.ts, which also decides what the two package
 * `require`s below resolve to). CommonJS with getters, like React Native's own
 * entry point: reading every export would load native modules the app doesn't
 * have.
 */
const ReactNative = require("react-native");
const ExpoRTL = require("expo-rtl");
const { COMPONENTS } = require("./components");
const { copyStatics } = require("./copyStatics");

const exported = Object.getOwnPropertyDescriptors(ReactNative);

for (const name of COMPONENTS) {
  // react-native-web has no DrawerLayoutAndroid
  if (!(name in ReactNative)) continue;
  let component;
  exported[name] = {
    configurable: true,
    enumerable: true,
    get: () => (component ??= copyStatics(ReactNative[name], ExpoRTL[name])),
  };
}

module.exports = Object.defineProperties({}, exported);
