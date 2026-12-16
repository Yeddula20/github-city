import test from "node:test";
import assert from "node:assert/strict";
import {
  fetchCommitSnapshot,
  fetchRecentCommits,
  fetchRepositoryFiles,
  parseRepositoryUrl,
} from "../src/github-api.js";

function jsonResponse(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(t, handler) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = handler;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
}

test("parses public repository URLs and optional .git suffixes", () => {
  assert.deepEqual(parseRepositoryUrl("https://www.github.com/octocat/Hello-World.git/"), {
    owner: "octocat",
    repository: "Hello-World",
  });
});

test("rejects non-GitHub links and branch or file URLs", () => {
  assert.throws(
    () => parseRepositoryUrl("https://example.com/octocat/Hello-World"),
    /public GitHub URL/,
  );
  assert.throws(
    () => parseRepositoryUrl("https://github.com/octocat/Hello-World/tree/main"),
    /main URL/,
  );
});

test("fetches the default branch tree and keeps only file blobs", async (t) => {
  const requests = [];
  mockFetch(t, async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith("/repos/demo/project")) {
      return jsonResponse({
        full_name: "demo/project",
        default_branch: "feature/demo",
      });
    }

    return jsonResponse({
      truncated: false,
      tree: [
        { path: "z.js", size: 20, type: "blob" },
        { path: "assets", type: "tree" },
        { path: "a/readme.md", size: 12, type: "blob" },
        { path: "vendor", type: "commit" },
      ],
    });
  });

  const result = await fetchRepositoryFiles("https://github.com/demo/project");

  assert.equal(result.fullName, "demo/project");
  assert.equal(result.defaultBranch, "feature/demo");
  assert.deepEqual(result.files, [
    { path: "a/readme.md", size: 12 },
    { path: "z.js", size: 20 },
  ]);
  assert.equal(result.capped, false);
  assert.equal(result.truncated, false);
  assert.match(requests[1].url, /feature%2Fdemo\?recursive=1$/);
  assert.equal(requests[0].options.headers.Authorization, undefined);
});

test("caps the city at 500 files and reports truncated trees", async (t) => {
  const entries = Array.from({ length: 501 }, (_, index) => ({
    path: `file-${String(index).padStart(3, "0")}.js`,
    size: index,
    type: "blob",
  }));
  mockFetch(t, async (url) =>
    url.endsWith("/repos/demo/large")
      ? jsonResponse({ full_name: "demo/large", default_branch: "main" })
      : jsonResponse({ truncated: true, tree: entries }),
  );

  const result = await fetchRepositoryFiles("https://github.com/demo/large");

  assert.equal(result.files.length, 500);
  assert.equal(result.files[0].path, "file-000.js");
  assert.equal(result.files.at(-1).path, "file-499.js");
  assert.equal(result.capped, true);
  assert.equal(result.truncated, true);
});

test("explains a missing or private repository", async (t) => {
  mockFetch(t, async () => jsonResponse({ message: "Not Found" }, 404));
  await assert.rejects(
    fetchRepositoryFiles("https://github.com/demo/missing"),
    /Repository not found.*public/,
  );
});

test("explains unauthenticated API rate limits", async (t) => {
  mockFetch(t, async () =>
    jsonResponse(
      { message: "API rate limit exceeded" },
      403,
      { "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": "0" },
    ),
  );
  await assert.rejects(
    fetchRepositoryFiles("https://github.com/demo/limited"),
    /unauthenticated API rate limit.*Wait a little while/,
  );
});

test("turns network failures and empty repositories into useful errors", async (t) => {
  mockFetch(t, async () => {
    throw new TypeError("fetch failed");
  });
  await assert.rejects(
    fetchRepositoryFiles("https://github.com/demo/offline"),
    /Could not connect to GitHub/,
  );

  globalThis.fetch = async (url) =>
    url.endsWith("/repos/demo/empty")
      ? jsonResponse({ full_name: "demo/empty", default_branch: "main" })
      : jsonResponse({ truncated: false, tree: [] });
  await assert.rejects(
    fetchRepositoryFiles("https://github.com/demo/empty"),
    /No files were found in the default branch/,
  );
});

test("loads at most 30 recent commits and caches the result", async (t) => {
  let requestCount = 0;
  const commits = Array.from({ length: 32 }, (_, index) => ({
    sha: (index + 1).toString(16).padStart(40, "0"),
    commit: {
      author: { date: "2025-01-02T03:04:05Z" },
      message: `Commit ${index}\nLong description`,
    },
  }));
  mockFetch(t, async (url) => {
    requestCount += 1;
    assert.match(url, /\/repos\/demo\/history-test\/commits\?sha=main&per_page=30$/);
    return jsonResponse(commits);
  });

  const repository = {
    owner: "demo",
    repository: "history-test",
    defaultBranch: "main",
  };
  const first = await fetchRecentCommits(repository);
  const second = await fetchRecentCommits(repository);

  assert.equal(first.commits.length, 30);
  assert.equal(first.commits[0].message, "Commit 0");
  assert.equal(first.commits[0].date, "2025-01-02T03:04:05Z");
  assert.equal(first.fromCache, false);
  assert.equal(second.fromCache, true);
  assert.equal(requestCount, 1);
});

test("loads commit snapshots with file SHAs and caches them", async (t) => {
  let requestCount = 0;
  const commitSha = "b".repeat(40);
  mockFetch(t, async (url) => {
    requestCount += 1;
    assert.match(url, new RegExp(`/git/trees/${commitSha}\\?recursive=1$`));
    return jsonResponse({
      truncated: false,
      tree: [
        { path: "src/app.js", size: 42, sha: "blob-sha", type: "blob" },
        { path: "src", type: "tree" },
      ],
    });
  });

  const repository = { owner: "demo", repository: "tree-cache-test" };
  const first = await fetchCommitSnapshot(repository, commitSha);
  const second = await fetchCommitSnapshot(repository, commitSha);

  assert.deepEqual(first.files, [{ path: "src/app.js", size: 42, sha: "blob-sha" }]);
  assert.equal(first.fromCache, false);
  assert.equal(second.fromCache, true);
  assert.equal(requestCount, 1);
});
