import { createCity } from "./city.js";
import { DEMO_FILES } from "./demo-data.js";

const stage = document.querySelector("#city-stage");
const status = document.querySelector("#city-status");
const message = document.querySelector(".city-message");

if (!(stage instanceof HTMLElement) || !(status instanceof HTMLElement)) {
  throw new Error("The city stage and status elements must exist in index.html.");
}

try {
  const city = createCity(stage, DEMO_FILES);
  message?.remove();
  status.textContent = `${city.buildingCount} sample buildings · ${city.districtCount} districts`;
} catch (error) {
  console.error("Could not start the 3D city.", error);
  status.textContent = "The 3D view could not start. Try a recent browser with WebGL enabled.";
  if (message) {
    message.textContent = "The 3D view could not start. Check your browser's WebGL settings.";
  }
}
