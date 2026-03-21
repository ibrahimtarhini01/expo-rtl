declare module "react-native-css-interop" {
  export function cssInterop(
    component: React.ComponentType<any>,
    mapping: Record<string, string>
  ): void;
}
