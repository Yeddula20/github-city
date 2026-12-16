import { createCity } from "./city.js";
import { DEMO_FILES, FILE_CATEGORIES, getFileCategory } from "./demo-data.js";
import {
  fetchCommitSnapshot,
  fetchRecentCommits,
  fetchRepositoryFiles,
} from "./github-api.js";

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
const historyPanel = document.querySelector("#history-panel");
const loadHistoryButton = document.querySelector("#load-history");
const historySlider = document.querySelector("#history-slider");
const historyPosition = document.querySelector("#history-commit-position");
const historySummary = document.querySelector("#history-commit-summary");
const historyHeightNote = document.querySelector("#history-height-note");
const historyStatus = document.querySelector("#history-status");
const addedCount = document.querySelector("#added-count");
const changedCount = document.querySelector("#changed-count");
const deletedCount = document.querySelector("#deleted-count");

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
  !(demoFileNote instanceof HTMLElement) ||
  !(historyPanel instanceof HTMLElement) ||
  !(loadHistoryButton instanceof HTMLButtonElement) ||
  !(historySlider instanceof HTMLInputElement) ||
  !(historyPosition instanceof HTMLElement) ||
  !(historySummary instanceof HTMLElement) ||
  !(historyHeightNote instanceof HTMLElement) ||
  !(historyStatus instanceof HTMLElement) ||
  !(addedCount instanceof HTMLElement) ||
  !(changedCount instanceof HTMLElement) ||
  !(deletedCount instanceof HTMLElement)
) {
  throw new Error("The city page is missing a required form or display element.");
}

let currentCity;
let currentFiles = DEMO_FILES;
let currentRepository = null;
let historyCommits = [];
let historySnapshots = new Map();
let historyRequestId = 0;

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
  const revision = currentRepository.selectedCommitSha || currentRepository.defaultBranch;
  const branchPath = revision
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

function showCity(files, name, source, note, repository = null, options = {}) {
  const nextCity = createCity(stage, files, {
    onSelect: showFileDetails,
    tooltip,
    changedFiles: options.changedFiles,
    deletedFiles: options.deletedFiles,
  });
  const previousCity = currentCity;
  currentCity = nextCity;
  currentFiles = files;
  currentRepository = repository
    ? { ...repository, selectedCommitSha: options.commitSha ?? null }
    : null;
  previousCity?.dispose();
  repoLabel.textContent = source;
  cityHeading.textContent = name;
  sourceLabel.textContent = source === "SAMPLE REPOSITORY" ? "DEMO MODE" : "PUBLIC REPO";
  sourceNote.textContent = note;
  stage.setAttribute("aria-label", `3D city for ${name}`);
  if (!options.preserveSearch) {
    searchInput.value = "";
  }
  detailsPanel.hidden = true;
  updateSearch(searchInput.value);
}

function resetHistory() {
  historyRequestId += 1;
  historyCommits = [];
  historySnapshots = new Map();
  historyPanel.hidden = true;
  historySlider.disabled = true;
  historySlider.min = "0";
  historySlider.max = "0";
  historySlider.value = "0";
  historyPosition.textContent = "Load commit history to begin.";
  historySummary.textContent = "";
  historyHeightNote.hidden = true;
  historyStatus.textContent = "Commit history is available for public GitHub repositories.";
  loadHistoryButton.textContent = "Load last 30 commits";
  addedCount.textContent = "0";
  changedCount.textContent = "0";
  deletedCount.textContent = "0";
  loadHistoryButton.disabled = false;
}

function getSnapshot(repository, commitSha) {
  if (!historySnapshots.has(commitSha)) {
    const request = fetchCommitSnapshot(repository, commitSha).catch((error) => {
      historySnapshots.delete(commitSha);
      throw error;
    });
    historySnapshots.set(commitSha, request);
  }
  return historySnapshots.get(commitSha);
}

function getCommitDate(commit) {
  if (!commit.date) {
    return "date unavailable";
  }
  const date = new Date(commit.date);
  return Number.isNaN(date.getTime()) ? "date unavailable" : date.toLocaleString();
}

function getCommitChanges(current, older) {
  const olderFiles = new Map((older?.files ?? []).map((file) => [file.path, file]));
  const currentPaths = new Set(current.files.map((file) => file.path));
  const changedFiles = new Map();
  const deletedFiles = [];
  let added = 0;
  let changed = 0;

  if (older) {
    for (const file of current.files) {
      const previous = olderFiles.get(file.path);
      if (!previous) {
        added += 1;
        changedFiles.set(file.path, "added");
      } else if (
        (file.sha && previous.sha && file.sha !== previous.sha) ||
        file.size !== previous.size
      ) {
        changed += 1;
        changedFiles.set(file.path, "changed");
      }
    }

    for (const file of older.files) {
      if (!currentPaths.has(file.path)) {
        deletedFiles.push(file);
      }
    }
  }

  return { added, changed, deleted: deletedFiles.length, changedFiles, deletedFiles };
}

async function showSelectedHistoryCommit() {
  if (!currentRepository || historyCommits.length === 0) {
    return;
  }

  const requestId = ++historyRequestId;
  const repository = currentRepository;
  const selectedPosition = Number(historySlider.value);
  const commitIndex = historyCommits.length - 1 - selectedPosition;
  const commit = historyCommits[commitIndex];
  const olderCommit = historyCommits[commitIndex + 1] ?? null;
  historySlider.disabled = true;
  loadHistoryButton.disabled = true;
  setLoading(true, "Loading this commit's files…");
  historyStatus.textContent = "Loading the selected commit and its previous snapshot…";

  try {
    const [current, older] = await Promise.all([
      getSnapshot(repository, commit.sha),
      olderCommit ? getSnapshot(repository, olderCommit.sha) : Promise.resolve(null),
    ]);
    if (requestId !== historyRequestId || currentRepository?.fullName !== repository.fullName) {
      return;
    }

    const changes = getCommitChanges(current, older);
    showCity(
      current.files,
      repository.fullName,
      "PUBLIC REPOSITORY",
      `Commit ${commit.sha.slice(0, 7)} · historical file sizes are approximate`,
      repository,
      {
        changedFiles: changes.changedFiles,
        deletedFiles: changes.deletedFiles,
        commitSha: commit.sha,
        preserveSearch: true,
      },
    );
    historyPosition.textContent =
      `Commit ${selectedPosition + 1} of ${historyCommits.length} · ${getCommitDate(commit)}`;
    historySummary.textContent = commit.message;
    historyHeightNote.hidden = selectedPosition === historyCommits.length - 1;
    addedCount.textContent = String(changes.added);
    changedCount.textContent = String(changes.changed);
    deletedCount.textContent = String(changes.deleted);

    const notes = [];
    if (current.capped || current.truncated || older?.capped || older?.truncated) {
      notes.push("At least one commit tree is incomplete; change counts may be underreported.");
    }
    if (!older) {
      notes.push("This is the oldest commit in the returned window; earlier changes are not compared.");
    }
    notes.push(current.fromCache ? "Loaded from cache." : "Loaded from GitHub.");
    historyStatus.textContent = notes.join(" ");
    status.textContent =
      `${repository.fullName} · commit ${commit.sha.slice(0, 7)} · ${current.files.length} files`;
  } catch (error) {
    if (requestId !== historyRequestId) {
      return;
    }
    const repositoryName = repository.fullName;
    console.error("Could not load repository commit history.", error);
    resetHistory();
    showCity(
      DEMO_FILES,
      "github-city",
      "SAMPLE REPOSITORY",
      "History could not be loaded · switched to built-in demo data",
    );
    status.textContent =
      `Could not load history for ${repositoryName}: ${getErrorMessage(error)} Switched to the built-in demo.`;
    setLoading(false);
  } finally {
    if (requestId === historyRequestId) {
      historySlider.disabled = historyCommits.length === 0;
      loadHistoryButton.disabled = historyCommits.length > 0;
      setLoading(false);
    }
  }
}

async function loadHistory() {
  if (!currentRepository) {
    historyStatus.textContent = "Build a city from a public GitHub repository first.";
    return;
  }

  const repository = currentRepository;
  const requestId = ++historyRequestId;
  loadHistoryButton.disabled = true;
  setLoading(true, "Fetching the latest 30 commits…");
  historyStatus.textContent = "Contacting GitHub for recent commit history…";
  try {
    const result = await fetchRecentCommits(repository);
    if (
      requestId !== historyRequestId ||
      currentRepository?.fullName !== repository.fullName
    ) {
      return;
    }
    historyCommits = result.commits;
    historySnapshots = new Map();
    historyPanel.hidden = false;
    historySlider.min = "0";
    historySlider.max = String(historyCommits.length - 1);
    historySlider.value = String(historyCommits.length - 1);
    historySlider.disabled = false;
    historyStatus.textContent = result.fromCache
      ? "Recent commits loaded from cache."
      : "Recent commits loaded from GitHub. Commit file trees load as you explore.";
    loadHistoryButton.textContent = "History loaded";
  } catch (error) {
    if (requestId !== historyRequestId) {
      return;
    }
    const repositoryName = repository.fullName;
    console.error("Could not load commit history.", error);
    resetHistory();
    showCity(
      DEMO_FILES,
      "github-city",
      "SAMPLE REPOSITORY",
      "History could not be loaded · switched to built-in demo data",
    );
    status.textContent =
      `Could not load history for ${repositoryName}: ${getErrorMessage(error)} Switched to the built-in demo.`;
    setLoading(false);
    return;
  } finally {
    if (requestId === historyRequestId) {
      setLoading(false);
      if (historyCommits.length > 0) {
        loadHistoryButton.disabled = true;
      }
    }
  }
  await showSelectedHistoryCommit();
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
    resetHistory();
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
    resetHistory();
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
loadHistoryButton.addEventListener("click", loadHistory);
historySlider.addEventListener("input", showSelectedHistoryCommit);
closeDetailsButton.addEventListener("click", () => {
  detailsPanel.hidden = true;
  searchInput.focus();
});
