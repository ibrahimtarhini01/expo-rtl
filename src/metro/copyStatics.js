// Belong to the React component itself, not to its public API
const REACT_STATICS = new Set([
  "$$typeof",
  "compare",
  "contextType",
  "defaultProps",
  "displayName",
  "getDerivedStateFromError",
  "getDerivedStateFromProps",
  "propTypes",
  "render",
  "type",
]);

/** `Image.getSize`, `TextInput.State`, `ScrollView.Context`, ... */
exports.copyStatics = function copyStatics(from, to) {
  for (const key of Object.keys(from ?? {})) {
    if (REACT_STATICS.has(key) || key in to) continue;
    Object.defineProperty(to, key, Object.getOwnPropertyDescriptor(from, key));
  }
  return to;
};
