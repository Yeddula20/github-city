import { createCity } from "./city.js";
import { DEMO_FILES } from "./demo-data.js";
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
  !(sourceNote instanceof HTMLElement)
) {
  throw new Error("The city page is missing a required form or display element.");
}

function setLoading(isLoading, text = "") {
  buildButton.disabled = isLoading;
  demoButton.disabled = isLoading;
  repoInput.disabled = isLoading;
  form.setAttribute("aria-busy", String(isLoading));
  loadingOverlay.hidden = !isLoading;
  loadingText.textContent = text;
}

function showCity(files, name, source, note) {
  const nextCity = createCity(stage, files);
  const previousCity = currentCity;
  currentCity = nextCity;
  previousCity?.dispose();
  repoLabel.textContent = source;
  cityHeading.textContent = name;
  sourceLabel.textContent = source === "SAMPLE REPOSITORY" ? "DEMO MODE" : "PUBLIC REPO";
  sourceNote.textContent = note;
  stage.setAttribute("aria-label", `3D city for ${name}`);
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

let currentCity;

try {
  currentCity = createCity(stage, DEMO_FILES);
  message?.remove();
  status.textContent = `${currentCity.buildingCount} sample buildings · ${currentCity.districtCount} districts`;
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
