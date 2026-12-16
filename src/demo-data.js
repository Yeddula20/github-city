export const DEMO_FILES = [
  { path: "README.md", size: 1240 },
  { path: "index.html", size: 18700 },
  { path: "package.json", size: 930 },
  { path: ".gitignore", size: 310 },
  { path: "vite.config.js", size: 1460 },
  { path: "eslint.config.js", size: 2130 },
  { path: "src/main.js", size: 31800 },
  { path: "src/city.js", size: 42800 },
  { path: "src/demo-data.js", size: 2400 },
  { path: "src/city-layout.js", size: 6800 },
  { path: "src/city-colors.js", size: 3200 },
  { path: "src/focus-controller.js", size: 5100 },
  { path: "src/components/search-box.js", size: 3100 },
  { path: "src/components/legend.js", size: 1900 },
  { path: "src/components/details-panel.js", size: 2300 },
  { path: "src/components/city-toolbar.js", size: 2800 },
  { path: "src/components/repository-card.js", size: 3700 },
  { path: "src/components/file-search.js", size: 2150 },
  { path: "src/components/commit-timeline.js", size: 4600 },
  { path: "src/components/fly-controls.js", size: 2600 },
  { path: "public/city-mark.svg", size: 18600 },
  { path: "public/city-favicon.svg", size: 860 },
  { path: "public/city-banner.svg", size: 9200 },
  { path: "public/icons/city.svg", size: 710 },
  { path: "public/icons/search.svg", size: 420 },
  { path: "public/icons/folder.svg", size: 630 },
  { path: "public/icons/compass.svg", size: 540 },
  { path: "tests/city.test.js", size: 2260 },
  { path: "tests/github-api.test.js", size: 14300 },
  { path: "tests/city-layout.test.js", size: 3850 },
  { path: "tests/city-view.test.js", size: 4720 },
  { path: "tests/search.test.js", size: 1940 },
  { path: "docs/design-notes.md", size: 2400 },
  { path: "docs/architecture.md", size: 4200 },
  { path: "docs/local-development.md", size: 1800 },
  { path: ".github/ISSUE_TEMPLATE.md", size: 1260 },
  { path: ".github/workflows/checks.yml", size: 1200 },
  { path: ".github/workflows/deploy.yml", size: 1600 },
  { path: ".github/workflows/preview.yml", size: 1960 },
];

const DEMO_CHANGE_EVENTS = new Map([
  ["src/city.js", new Set([0, 1, 2, 4])],
  ["src/main.js", new Set([0, 2, 3])],
  ["index.html", new Set([1, 3])],
  ["public/city-mark.svg", new Set([0, 4])],
  ["tests/github-api.test.js", new Set([1, 2])],
  ["src/demo-data.js", new Set([3])],
]);

export const DEMO_COMMIT_SNAPSHOTS = Array.from({ length: 6 }, (_, index) => ({
  files: DEMO_FILES.map((file) => {
    let revision = 0;
    for (let boundary = 0; boundary < index; boundary += 1) {
      if (DEMO_CHANGE_EVENTS.get(file.path)?.has(boundary)) {
        revision += 1;
      }
    }
    return { ...file, sha: `demo-${file.path}-${revision}` };
  }),
}));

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
