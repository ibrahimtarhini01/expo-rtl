// See ../index.ts: Babel's react-native-web plugin imports each component from its own file
const { copyStatics } = require("../copyStatics");

exports.__esModule = true;
exports.default = copyStatics(
  require("react-native-web/dist/exports/TouchableWithoutFeedback").default,
  require("expo-rtl").TouchableWithoutFeedback
);
