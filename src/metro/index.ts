/**
 * Metro plugin that lets an app keep `import { View } from "react-native"`.
 *
 *   // metro.config.js
 *   const { withExpoRTL } = require("expo-rtl/metro");
 *   module.exports = withExpoRTL(getDefaultConfig(__dirname));
 *
 * Imports of "react-native" in the app's own files resolve to `./react-native.js`:
 * React Native with expo-rtl's components in place of the ones they wrap.
 * Files in node_modules keep the original React Native.
 */

import { COMPONENTS } from "./components";

declare const __dirname: string;
declare const process: { cwd(): string };

export interface ExpoRTLMetroOptions {
  /**
   * Files that keep the original React Native components, matched against the
   * absolute path (with `/` separators on every OS).
   */
  exclude?: RegExp | RegExp[];
  /**
   * Take the components from `expo-rtl/uniwind`, so `className` works.
   * Detected from the config when `withUniwindConfig` was applied first.
   */
  uniwind?: boolean;
}

type Resolver = (context: any, moduleName: string, platform: string | null) => any;

const toPosix = (path: string) => path.replace(/\\/g, "/");

const separator = __dirname.includes("\\") ? "\\" : "/";
const REACT_NATIVE_WITH_RTL = [__dirname, "react-native.js"].join(separator);
const webComponent = (name: string) => [__dirname, "web", `${name}.js`].join(separator);
const REPLACEMENTS = new Set([REACT_NATIVE_WITH_RTL, ...COMPONENTS.map(webComponent)]);

/**
 * The file that replaces a module, or null to leave it alone. For web, Expo's
 * Babel preset has already turned `import { View } from "react-native"` into
 * `import View from "react-native-web/dist/exports/View"`, and `import * as RN`
 * into `react-native-web/dist/index`.
 */
function getReplacement(moduleName: string): string | null {
  if (moduleName === "react-native") return REACT_NATIVE_WITH_RTL;
  const web = /^react-native-web\/dist\/(?:cjs\/)?(?:index|exports\/(\w+))$/.exec(moduleName);
  if (!web) return null;
  const name = web[1];
  if (!name) return REACT_NATIVE_WITH_RTL;
  return name !== "DrawerLayoutAndroid" && COMPONENTS.includes(name) ? webComponent(name) : null;
}

/** dist/commonjs/metro -> the package itself, which may be linked from outside node_modules. */
const PACKAGE_ROOT = `${toPosix(__dirname).split("/").slice(0, -3).join("/")}/`;

export function withExpoRTL<T extends object>(config: T, options: ExpoRTLMetroOptions = {}): T {
  const { resolver, transformer, projectRoot } = config as any;
  const previousResolver: Resolver | undefined = resolver?.resolveRequest;
  const excluded = ([] as RegExp[]).concat(options.exclude ?? []);
  const usesUniwind = options.uniwind ?? transformer?.uniwind != null;
  const components = usesUniwind ? "expo-rtl/uniwind" : "expo-rtl";
  const appOrigin = [projectRoot ?? process.cwd(), "package.json"].join(separator);

  const isAppFile = (file: string) => {
    const path = toPosix(file);
    return (
      !path.includes("/node_modules/") &&
      !path.startsWith(PACKAGE_ROOT) &&
      !excluded.some((pattern) => path.search(pattern) !== -1)
    );
  };

  const resolveRequest: Resolver = (context, moduleName, platform) => {
    const resolve: Resolver = previousResolver ?? context.resolveRequest;

    if (!moduleName.startsWith(".") && REPLACEMENTS.has(context.originModulePath)) {
      // Resolve as the app does. `isESMImport` picks the same build of expo-rtl
      // as the app's own `import`s: a second copy would have its own React
      // contexts and never see the app's RTLProvider.
      return resolve(
        { ...context, originModulePath: appOrigin, isESMImport: moduleName === "expo-rtl" },
        moduleName === "expo-rtl" ? components : moduleName,
        platform
      );
    }
    const replacement = getReplacement(moduleName);
    if (replacement && isAppFile(context.originModulePath)) {
      return { type: "sourceFile", filePath: replacement };
    }
    return resolve(context, moduleName, platform);
  };

  return { ...config, resolver: { ...resolver, resolveRequest } };
}
