const status = document.querySelector("#phase-status");

if (!(status instanceof HTMLElement)) {
  throw new Error("The Phase 1 status element is missing from index.html.");
}
