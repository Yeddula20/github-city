import test from "node:test";
import assert from "node:assert/strict";
import {
  getBuildingHeight,
  getFileCategory,
  getFileColor,
} from "../src/demo-data.js";

test("maps common extensions and extensionless documentation to file types", () => {
  assert.equal(getFileCategory("src/main.JS"), "JavaScript");
  assert.equal(getFileCategory("README"), "Docs");
  assert.equal(getFileCategory("assets/city.svg"), "Images");
  assert.equal(getFileCategory("unknown.bin"), "Other");
  assert.equal(getFileColor("src/main.js"), "#f4b942");
});

test("scales building height logarithmically and caps huge files", () => {
  assert.equal(getBuildingHeight(0), 0.55);
  assert.ok(getBuildingHeight(1024) > getBuildingHeight(0));
  assert.ok(getBuildingHeight(10_000) > getBuildingHeight(1024));
  assert.equal(getBuildingHeight(1_000_000_000), 3.2);
  assert.throws(() => getBuildingHeight(-1), RangeError);
});
