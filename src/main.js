import { createCity } from "./city.js";
import { DEMO_FILES, FILE_CATEGORIES, getFileCategory } from "./demo-data.js";
import { fetchRepositoryFiles } from "./github-api.js";

const form = document.querySelector("#repo-form");
const repoInput = document.querySelector("#repo-url");
const buildButton = document.querySelector("#build-button");
const demoButton = document.querySelector("#demo-button");
const stage = document.querySelector("#city-stage");
const status = document.querySelector("#city-status");
const message = document.querySelector(".city-message");
const loadingOverlay = document.querySelector("#loading-overlay");
const loadingText = document.querySelector("#loading-text");
const repoLabel = document.querySelector("#repo-label");
const cityHeading = document.querySelector("#city-heading");
const sourceLabel = document.querySelector("#source-label");
const sourceNote = document.querySelector("#city-source-note");
const tooltip = document.querySelector("#file-tooltip");
const searchInput = document.querySelector("#file-search");
const searchStatus = document.querySelector("#search-status");
const legendList = document.querySelector("#file-legend-list");
const detailsPanel = document.querySelector("#file-details");
const closeDetailsButton = document.querySelector("#close-details");
const detailName = document.querySelector("#detail-name");
const detailPath = document.querySelector("#detail-path");
const detailSize = document.querySelector("#detail-size");
const detailType = document.querySelector("#detail-type");
const fileLink = document.querySelector("#file-link");
const demoFileNote = document.querySelector("#demo-file-note");

if (
  !(form instanceof HTMLFormElement) ||
  !(repoInput instanceof HTMLInputElement) ||
  !(buildButton instanceof HTMLButtonElement) ||
  !(demoButton instanceof HTMLButtonElement) ||
  !(stage instanceof HTMLElement) ||
  !(status instanceof HTMLElement) ||
  !(loadingOverlay instanceof HTMLElement) ||
  !(loadingText instanceof HTMLElement) ||
  !(repoLabel instanceof HTMLElement) ||
  !(cityHeading instanceof HTMLElement) ||
  !(sourceLabel instanceof HTMLElement) ||
  !(sourceNote instanceof HTMLElement) ||
  !(tooltip instanceof HTMLElement) ||
  !(searchInput instanceof HTMLInputElement) ||
  !(searchStatus instanceof HTMLElement) ||
  !(legendList instanceof HTMLUListElement) ||
  !(detailsPanel instanceof HTMLElement) ||
  !(closeDetailsButton instanceof HTMLButtonElement) ||
  !(detailName instanceof HTMLElement) ||
  !(detailPath instanceof HTMLElement) ||
  !(detailSize instanceof HTMLElement) ||
  !(detailType instanceof HTMLElement) ||
  !(fileLink instanceof HTMLAnchorElement) ||
  !(demoFileNote instanceof HTMLElement)
) {
  throw new Error("The city page is missing a required form or display element.");
}

let currentCity;
let currentFiles = DEMO_FILES;
let currentRepository = null;

function setLoading(isLoading, text = "") {
  buildButton.disabled = isLoading;
  demoButton.disabled = isLoading;
  repoInput.disabled = isLoading;
  form.setAttribute("aria-busy", String(isLoading));
  loadingOverlay.hidden = !isLoading;
  loadingText.textContent = text;
}

function getFileUrl(path) {
  const repositoryPath = currentRepository.fullName
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  const branchPath = currentRepository.defaultBranch
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  const filePath = path
    .split("/")
    .map(encodeURIComponent)
    .join("/");
  return `https://github.com/${repositoryPath}/blob/${branchPath}/${filePath}`;
}

function formatFileSize(size) {
  if (size < 1024) {
    return `${new Intl.NumberFormat().format(size)} bytes`;
  }

  const units = ["KB", "MB", "GB", "TB"];
  let value = size;
  let unitIndex = -1;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} ${units[unitIndex]}`;
}

function showFileDetails(file) {
  detailName.textContent = file.path.split("/").at(-1) ?? file.path;
  detailPath.textContent = file.path;
  detailSize.textContent = formatFileSize(file.size);
  detailType.textContent = getFileCategory(file.path);

  if (currentRepository) {
    fileLink.href = getFileUrl(file.path);
    fileLink.hidden = false;
    demoFileNote.hidden = true;
  } else {
    fileLink.removeAttribute("href");
    fileLink.hidden = true;
    demoFileNote.hidden = false;
  }

  detailsPanel.hidden = false;
  detailsPanel.scrollIntoView({ block: "nearest" });
}

function updateSearch(query = "") {
  const matches = currentCity?.search(query) ?? 0;
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    searchStatus.textContent = `Showing all ${currentFiles.length} files`;
  } else if (matches === 0) {
    searchStatus.textContent = "No matching files.";
  } else {
    searchStatus.textContent = `${matches} of ${currentFiles.length} files match`;
  }
  detailsPanel.hidden = true;
}

function renderFileLegend() {
  for (const [category, details] of Object.entries(FILE_CATEGORIES)) {
    const item = document.createElement("li");
    item.className = "legend-item";

    const swatch = document.createElement("span");
    swatch.className = "legend-swatch";
    swatch.style.backgroundColor = details.color;
    swatch.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.textContent = category;
    item.append(swatch, label);
    legendList.append(item);
  }
}

function showCity(files, name, source, note, repository = null) {
  const nextCity = createCity(stage, files, {
    onSelect: showFileDetails,
    tooltip,
  });
  const previousCity = currentCity;
  currentCity = nextCity;
  currentFiles = files;
  currentRepository = repository;
  previousCity?.dispose();
  repoLabel.textContent = source;
  cityHeading.textContent = name;
  sourceLabel.textContent = source === "SAMPLE REPOSITORY" ? "DEMO MODE" : "PUBLIC REPO";
  sourceNote.textContent = note;
  stage.setAttribute("aria-label", `3D city for ${name}`);
  searchInput.value = "";
  detailsPanel.hidden = true;
  updateSearch();
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "Something unexpected happened.";
}

function getRepositoryStatus(result) {
  const notes = [
    `${result.files.length} buildings`,
    `default branch: ${result.defaultBranch}`,
  ];
  if (result.capped) {
    notes.push("showing the first 500 files");
  }
  if (result.truncated) {
    notes.push("GitHub marked this file tree as incomplete");
  }
  return `${result.fullName} · ${notes.join(" · ")}`;
}

renderFileLegend();

try {
  currentCity = createCity(stage, DEMO_FILES, {
    onSelect: showFileDetails,
    tooltip,
  });
  message?.remove();
  status.textContent = `${currentCity.buildingCount} sample buildings · ${currentCity.districtCount} districts`;
  updateSearch();
} catch (error) {
  console.error("Could not start the 3D city.", error);
  status.textContent = "The 3D view could not start. Try a recent browser with WebGL enabled.";
  if (message) {
    message.textContent = "The 3D view could not start. Check your browser's WebGL settings.";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setLoading(true, "Fetching repository files from GitHub…");
  status.textContent = "Contacting GitHub's public API…";

  try {
    const result = await fetchRepositoryFiles(repoInput.value);
    loadingText.textContent = `Building a city with ${result.files.length} files…`;
    showCity(
      result.files,
      result.fullName,
      "PUBLIC REPOSITORY",
      `Fetched from ${result.defaultBranch} · no sign-in or token used`,
      result,
    );
    status.textContent = getRepositoryStatus(result);
  } catch (error) {
    console.error("Could not build a city from that repository.", error);
    status.textContent = `${getErrorMessage(error)} The current city is unchanged.`;
  } finally {
    setLoading(false);
  }
});

demoButton.addEventListener("click", () => {
  setLoading(true, "Loading the built-in demo…");
  try {
    showCity(
      DEMO_FILES,
      "github-city",
      "SAMPLE REPOSITORY",
      "Built-in sample data · no GitHub API calls",
    );
    status.textContent = `${currentCity.buildingCount} sample buildings · ${currentCity.districtCount} districts`;
  } catch (error) {
    console.error("Could not load the demo city.", error);
    status.textContent = `Could not load the demo city: ${getErrorMessage(error)}`;
  } finally {
    setLoading(false);
  }
});

searchInput.addEventListener("input", () => updateSearch(searchInput.value));
closeDetailsButton.addEventListener("click", () => {
  detailsPanel.hidden = true;
  searchInput.focus();
});
