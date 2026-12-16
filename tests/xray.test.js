import test from "node:test";
import assert from "node:assert/strict";
import { rankXrayFiles, resolveXraySnapshots } from "../src/xray.js";
import { DEMO_COMMIT_SNAPSHOTS, DEMO_FILES } from "../src/demo-data.js";

test("ranks files using size and changes between commit snapshots", () => {
  const files = [
    { path: "large-often.js", size: 40_000, sha: "new-large" },
    { path: "small-often.js", size: 900, sha: "new-small" },
    { path: "large-once.js", size: 90_000, sha: "new-once" },
    { path: "unchanged.js", size: 2_000, sha: "same" },
  ];
  const snapshots = [
    { files },
    {
      files: [
        { path: "large-often.js", size: 40_000, sha: "middle-large" },
        { path: "small-often.js", size: 900, sha: "middle-small" },
        { path: "large-once.js", size: 90_000, sha: "old-once" },
        { path: "unchanged.js", size: 2_000, sha: "same" },
      ],
    },
    {
      files: [
        { path: "large-often.js", size: 40_000, sha: "old-large" },
        { path: "small-often.js", size: 900, sha: "old-small" },
        { path: "large-once.js", size: 90_000, sha: "old-once" },
        { path: "unchanged.js", size: 2_000, sha: "same" },
      ],
    },
  ];

  const ranked = rankXrayFiles(files, snapshots, 5);

  assert.deepEqual(ranked.map(({ path }) => path), [
    "large-often.js",
    "small-often.js",
    "large-once.js",
  ]);
  assert.deepEqual(ranked.map(({ changes }) => changes), [2, 2, 1]);
});

test("counts additions and removals and validates the result limit", () => {
  const files = [{ path: "added.js", size: 100, sha: "added" }];
  const ranked = rankXrayFiles(
    files,
    [{ files }, { files: [{ path: "removed.js", size: 1, sha: "removed" }] }],
  );

  assert.equal(ranked[0].changes, 1);
  assert.throws(() => rankXrayFiles(files, [], 0), RangeError);
});

test("uses size changes when snapshots do not include file SHAs", () => {
  const ranked = rankXrayFiles(
    [{ path: "file.js", size: 20 }],
    [
      { files: [{ path: "file.js", size: 20 }] },
      { files: [{ path: "file.js", size: 10 }] },
    ],
  );

  assert.equal(ranked[0].changes, 1);
});

test("excludes changed zero-byte files from the X-Ray estimate", () => {
  const files = [
    { path: "empty.js", size: 0, sha: "new-empty" },
    { path: "small.js", size: 1, sha: "new-small" },
  ];
  const snapshots = [
    { files },
    {
      files: [
        { path: "empty.js", size: 0, sha: "old-empty" },
        { path: "small.js", size: 1, sha: "old-small" },
      ],
    },
  ];

  const ranked = rankXrayFiles(files, snapshots);

  assert.deepEqual(ranked.map(({ path }) => path), ["small.js"]);
  assert.equal(ranked[0].score, 1);
});

test("uses demo snapshots when the first history load falls back to demo", async () => {
  let repository = { fullName: "demo/project" };
  let historyLoads = 0;
  let snapshotFetches = 0;

  const source = await resolveXraySnapshots({
    getRepository: () => repository,
    getCommits: () => [],
    loadHistory: async () => {
      historyLoads += 1;
      repository = null;
    },
    fetchSnapshots: async () => {
      snapshotFetches += 1;
      return [];
    },
    demoSnapshots: DEMO_COMMIT_SNAPSHOTS,
  });

  assert.equal(historyLoads, 1);
  assert.equal(snapshotFetches, 0);
  assert.equal(source.usedDemo, true);
  assert.strictEqual(source.snapshots, DEMO_COMMIT_SNAPSHOTS);
  assert.equal(rankXrayFiles(DEMO_FILES, source.snapshots).length, 5);
});

test("bundled demo history produces five X-Ray results", () => {
  const ranked = rankXrayFiles(DEMO_FILES, DEMO_COMMIT_SNAPSHOTS);

  assert.equal(DEMO_COMMIT_SNAPSHOTS.length, 6);
  assert.equal(ranked.length, 5);
  assert.equal(ranked[0].path, "src/city.js");
  assert.ok(ranked.every((file) => file.changes > 0));
});
