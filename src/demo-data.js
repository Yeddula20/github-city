export const DEMO_FILES = [
  { path: "README.md", size: 1240 },
  { path: "index.html", size: 2050 },
  { path: "package.json", size: 930 },
  { path: "src/main.js", size: 3100 },
  { path: "src/city.js", size: 7600 },
  { path: "src/demo-data.js", size: 2400 },
  { path: "src/components/search-box.js", size: 3100 },
  { path: "src/components/legend.js", size: 1900 },
  { path: "src/components/details-panel.js", size: 2300 },
  { path: "public/city-mark.svg", size: 1860 },
  { path: "public/icons/city.svg", size: 710 },
  { path: "tests/city.test.js", size: 2260 },
  { path: "tests/github-api.test.js", size: 3200 },
  { path: "docs/design-notes.md", size: 2400 },
  { path: ".github/workflows/checks.yml", size: 1200 },
  { path: ".github/workflows/deploy.yml", size: 1600 },
];

export const FILE_CATEGORIES = {
  JavaScript: { color: "#f4b942", extensions: ["js", "jsx", "mjs", "cjs"] },
  TypeScript: { color: "#63a6ff", extensions: ["ts", "tsx"] },
  Styles: { color: "#68d6c6", extensions: ["css", "scss", "sass", "less"] },
  Markup: { color: "#ff7f70", extensions: ["html", "htm", "xml"] },
  Data: { color: "#e6a56b", extensions: ["json", "yml", "yaml", "toml"] },
  Docs: { color: "#b7a4ff", extensions: ["md", "mdx", "txt", "rst"] },
  Images: { color: "#dd80c8", extensions: ["svg", "png", "jpg", "jpeg", "gif", "webp"] },
  Other: { color: "#94a3b8", extensions: [] },
};

const EXTENSION_CATEGORIES = new Map(
  Object.entries(FILE_CATEGORIES).flatMap(([category, details]) =>
    details.extensions.map((extension) => [extension, category]),
  ),
);

export function getFileCategory(path) {
  const fileName = path.split("/").at(-1) ?? "";
  if (/^(readme|license|licence|copying|notice|changelog|contributing)(\..*)?$/i.test(fileName)) {
    return "Docs";
  }

  const extension = fileName.split(".").at(-1)?.toLowerCase();
  return EXTENSION_CATEGORIES.get(extension) ?? "Other";
}

export function getFileColor(path) {
  const category = getFileCategory(path);
  return FILE_CATEGORIES[category].color;
}

export function getBuildingHeight(size) {
  if (!Number.isFinite(size) || size < 0) {
    throw new RangeError("File size must be a non-negative number.");
  }

  return Math.min(3.2, 0.55 + Math.log2(1 + size / 1024) * 0.42);
}
