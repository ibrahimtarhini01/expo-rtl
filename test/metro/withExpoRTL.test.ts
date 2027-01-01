import { withExpoRTL } from "../../src/metro";
import { COMPONENTS } from "../../src/metro/components";

declare const __dirname: string;
const path = require("path");

const REPLACEMENT = path.resolve(__dirname, "../../src/metro/react-native.js");
const APP = "/work/app";

type Request = { origin: string; name: string; isESMImport?: boolean };

/** Resolves `name` imported by `from`, and reports what reached the next resolver. */
function resolve(config: any, from: string, name = "react-native") {
  const passedOn: Request[] = [];
  const next = (context: any, moduleName: string) => {
    passedOn.push({
      origin: context.originModulePath,
      name: moduleName,
      isESMImport: context.isESMImport,
    });
    return { type: "sourceFile", filePath: `resolved:${moduleName}` };
  };
  const result = config.resolver.resolveRequest(
    { originModulePath: from, resolveRequest: next },
    name,
    "ios"
  );
  return { filePath: result.filePath, passedOn };
}

const config = withExpoRTL({ projectRoot: APP, resolver: { sourceExts: ["ts"] } });

describe("withExpoRTL", () => {
  it("replaces react-native in the app's files only", () => {
    expect(resolve(config, `${APP}/app/index.tsx`).filePath).toBe(REPLACEMENT);
    expect(resolve(config, "/work/packages/ui/Card.tsx").filePath).toBe(REPLACEMENT);
    expect(resolve(config, "C:\\work\\app\\index.tsx").filePath).toBe(REPLACEMENT);

    for (const file of [
      `${APP}/node_modules/some-lib/index.js`,
      "C:\\work\\app\\node_modules\\some-lib\\index.js",
    ]) {
      expect(resolve(config, file).filePath).toBe("resolved:react-native");
    }
  });

  it("leaves expo-rtl's own files alone when it is linked from outside node_modules", () => {
    // From src/metro, the package root is one level above the repository
    const own = path.resolve(__dirname, "../../src/components/View.tsx");
    expect(resolve(config, own).filePath).toBe("resolved:react-native");
  });

  it("does not touch other modules or react-native subpaths", () => {
    for (const name of ["react", "react-native/Libraries/Image/Image", "react-native-svg"]) {
      expect(resolve(config, `${APP}/index.tsx`, name).filePath).toBe(`resolved:${name}`);
    }
  });

  it("resolves the replacement's imports as the app would, to the ESM build of expo-rtl", () => {
    expect(resolve(config, REPLACEMENT, "expo-rtl").passedOn).toEqual([
      { origin: `${APP}/package.json`, name: "expo-rtl", isESMImport: true },
    ]);
    expect(resolve(config, REPLACEMENT).passedOn).toEqual([
      { origin: `${APP}/package.json`, name: "react-native", isESMImport: false },
    ]);
  });

  it("replaces what Babel turns react-native imports into for web", () => {
    const from = `${APP}/app/index.tsx`;
    const web = (name: string) => `react-native-web/dist/${name}`;
    const VIEW = path.resolve(__dirname, "../../src/metro/web/View.js");

    expect(resolve(config, from, web("index")).filePath).toBe(REPLACEMENT);
    expect(resolve(config, from, web("exports/View")).filePath).toBe(VIEW);
    expect(resolve(config, from, web("cjs/exports/View")).filePath).toBe(VIEW);
    for (const name of ["exports/StyleSheet", "exports/SafeAreaView", "exports/View/types"]) {
      expect(resolve(config, from, web(name)).filePath).toBe(`resolved:${web(name)}`);
    }

    // The replacement itself gets the original component, and its own files
    const inView = (name: string) => resolve(config, VIEW, name).passedOn[0];
    expect(inView(web("exports/View")).origin).toBe(`${APP}/package.json`);
    expect(inView("expo-rtl").isESMImport).toBe(true);
    expect(inView("../copyStatics")).toEqual({ origin: VIEW, name: "../copyStatics" });
  });

  it("has a web file for every component react-native-web has", () => {
    const files = require("fs").readdirSync(path.resolve(__dirname, "../../src/metro/web"));
    const expected = COMPONENTS.filter((name) => name !== "DrawerLayoutAndroid");
    expect(files.sort()).toEqual(expected.map((name) => `${name}.js`).sort());
    for (const name of expected) {
      const source = require("fs").readFileSync(
        path.resolve(__dirname, `../../src/metro/web/${name}.js`),
        "utf8"
      );
      expect(source).toContain(`require("react-native-web/dist/exports/${name}").default`);
      expect(source).toContain(`require("expo-rtl").${name}\n`);
    }
  });

  it("keeps the original components in excluded files", () => {
    const one = withExpoRTL({ projectRoot: APP }, { exclude: /\/maps\// });
    expect(resolve(one, `${APP}/maps/Map.tsx`).filePath).toBe("resolved:react-native");
    expect(resolve(one, "C:\\app\\maps\\Map.tsx").filePath).toBe("resolved:react-native");
    expect(resolve(one, `${APP}/index.tsx`).filePath).toBe(REPLACEMENT);

    // A global regex keeps state between calls to test()
    const many = withExpoRTL({ projectRoot: APP }, { exclude: [/a\.tsx$/g, /b\.tsx$/] });
    for (let i = 0; i < 3; i++) {
      expect(resolve(many, `${APP}/a.tsx`).filePath).toBe("resolved:react-native");
    }
    expect(resolve(many, `${APP}/b.tsx`).filePath).toBe("resolved:react-native");
  });

  it("uses the Uniwind components when Uniwind is configured", () => {
    const load = (cfg: any) => resolve(cfg, REPLACEMENT, "expo-rtl").passedOn[0].name;
    const uniwind = { projectRoot: APP, transformer: { uniwind: {} } };
    expect(load(withExpoRTL(uniwind))).toBe("expo-rtl/uniwind");
    expect(load(withExpoRTL(uniwind, { uniwind: false }))).toBe("expo-rtl");
    expect(load(withExpoRTL({ projectRoot: APP }, { uniwind: true }))).toBe("expo-rtl/uniwind");
  });

  it("keeps the rest of the config and goes through an existing resolver", () => {
    const resolveRequest = jest.fn(() => ({ type: "sourceFile", filePath: "theirs" }));
    const input = { projectRoot: APP, resolver: { sourceExts: ["ts"], resolveRequest } };
    const output = withExpoRTL(input);
    expect(output.resolver.sourceExts).toEqual(["ts"]);
    expect(input.resolver.resolveRequest).toBe(resolveRequest);
    expect(resolve(output, `${APP}/index.tsx`, "react").filePath).toBe("theirs");
    expect(resolve(output, `${APP}/index.tsx`).filePath).toBe(REPLACEMENT);
  });
});
