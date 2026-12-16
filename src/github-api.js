const API_ROOT = "https://api.github.com";
const MAX_FILES = 500;
const CACHE_PREFIX = "github-city:cache:v1:";
const COMMIT_CACHE_TTL = 10 * 60 * 1000;
const TREE_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
const API_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};
const responseCache = new Map();

function readCachedValue(key, ttl) {
  const now = Date.now();
  const memoryEntry = responseCache.get(key);
  if (memoryEntry && now - memoryEntry.savedAt < ttl) {
    return memoryEntry.value;
  }
  responseCache.delete(key);

  const storageKey = `${CACHE_PREFIX}${key}`;
  let storage;
  let serialized;
  try {
    storage = globalThis.localStorage;
    serialized = storage?.getItem(storageKey);
  } catch (error) {
    console.warn("Browser storage is unavailable; using in-memory history cache only.", error);
    return undefined;
  }
  if (!serialized) {
    return undefined;
  }

  try {
    const entry = JSON.parse(serialized);
    if (!Number.isFinite(entry.savedAt) || !("value" in entry)) {
      throw new Error("Cached GitHub response is missing its timestamp or value.");
    }
    if (now - entry.savedAt >= ttl) {
      storage.removeItem(storageKey);
      return undefined;
    }
    responseCache.set(key, entry);
    return entry.value;
  } catch (error) {
    console.warn("Ignoring an unreadable cached GitHub response.", error);
    try {
      storage.removeItem(storageKey);
    } catch (removeError) {
      console.warn("Could not remove the unreadable GitHub cache entry.", removeError);
    }
    return undefined;
  }
}

function writeCachedValue(key, value) {
  const entry = { savedAt: Date.now(), value };
  responseCache.set(key, entry);
  try {
    globalThis.localStorage?.setItem(
      `${CACHE_PREFIX}${key}`,
      JSON.stringify(entry),
    );
  } catch (error) {
    console.warn("Could not save history to browser storage; it remains cached for this session.", error);
  }
}

function createResponseError(response, payload) {
  if (response.status === 404) {
    return new Error("Repository not found. Check the URL and make sure it is public.");
  }

  if (response.status === 429 || response.status === 403) {
    const remaining = response.headers.get("X-RateLimit-Remaining");
    const isRateLimited =
      response.status === 429 ||
      remaining === "0" ||
      /rate limit/i.test(payload?.message ?? "");

    if (isRateLimited) {
      const reset = Number(response.headers.get("X-RateLimit-Reset"));
      const resetNote =
        Number.isFinite(reset) && reset > 0
          ? ` Try again after ${new Date(reset * 1000).toLocaleTimeString()}.`
          : " Wait a little while, then try again.";
      return new Error(`GitHub's unauthenticated API rate limit has been reached.${resetNote}`);
    }

    return new Error("GitHub denied the request. Check that the repository is public.");
  }

  return new Error(`GitHub returned an error (${response.status}). Try again in a little while.`);
}

async function getGitHubJson(url) {
  let response;
  try {
    response = await fetch(url, { headers: API_HEADERS });
  } catch {
    throw new Error("Could not connect to GitHub. Check your internet connection and try again.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) {
      throw createResponseError(response);
    }
    throw new Error("GitHub returned an unreadable response. Try again.");
  }

  if (!response.ok) {
    throw createResponseError(response, payload);
  }

  return payload;
}

function getFilesFromTree(tree, allowEmpty = false) {
  if (!Array.isArray(tree.tree)) {
    throw new Error("GitHub returned an unexpected file tree. Try again.");
  }

  const allFiles = tree.tree
    .filter((entry) => entry?.type === "blob" && typeof entry.path === "string")
    .sort((left, right) => left.path.localeCompare(right.path));
  const files = allFiles.slice(0, MAX_FILES).map((entry) => {
    const file = {
      path: entry.path,
      size: Number.isFinite(entry.size) && entry.size >= 0 ? entry.size : 0,
    };
    if (typeof entry.sha === "string") {
      file.sha = entry.sha;
    }
    return file;
  });

  if (!allowEmpty && files.length === 0) {
    throw new Error("No files were found in the default branch. Try another public repository.");
  }

  return {
    files,
    capped: allFiles.length > MAX_FILES,
    truncated: tree.truncated === true,
  };
}

export function parseRepositoryUrl(input) {
  if (typeof input !== "string" || input.trim() === "") {
    throw new Error("Enter a GitHub repository URL to build a city.");
  }

  let url;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("That URL does not look right. Use https://github.com/owner/repository.");
  }

  if (
    url.protocol !== "https:" ||
    !["github.com", "www.github.com"].includes(url.hostname.toLowerCase()) ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error("Use a public GitHub URL like https://github.com/owner/repository.");
  }

  let segments;
  try {
    segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    throw new Error("That repository URL contains an invalid path.");
  }

  if (segments.length !== 2) {
    throw new Error("Paste the repository's main URL, not a file or branch URL.");
  }

  const [owner, rawRepository] = segments;
  const repository = rawRepository.replace(/\.git$/i, "");
  if (
    !/^[a-zA-Z0-9-]+$/.test(owner) ||
    !/^[a-zA-Z0-9._-]+$/.test(repository) ||
    repository === "." ||
    repository === ".."
  ) {
    throw new Error("That URL does not contain a valid GitHub owner and repository name.");
  }

  return { owner, repository };
}

export async function fetchRepositoryFiles(input) {
  const { owner, repository } = parseRepositoryUrl(input);
  const repoPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repository)}`;
  const metadata = await getGitHubJson(`${API_ROOT}${repoPath}`);

  if (typeof metadata.default_branch !== "string" || metadata.default_branch === "") {
    throw new Error("GitHub did not provide a default branch for this repository.");
  }

  const tree = await getGitHubJson(
    `${API_ROOT}${repoPath}/git/trees/${encodeURIComponent(metadata.default_branch)}?recursive=1`,
  );
  const fileTree = getFilesFromTree(tree);

  return {
    owner,
    repository,
    fullName: metadata.full_name || `${owner}/${repository}`,
    defaultBranch: metadata.default_branch,
    ...fileTree,
  };
}

export async function fetchRecentCommits(repository) {
  const { owner, repository: name, defaultBranch } = repository ?? {};
  if (
    typeof owner !== "string" ||
    typeof name !== "string" ||
    typeof defaultBranch !== "string" ||
    defaultBranch === ""
  ) {
    throw new Error("A loaded public repository is needed to read its commit history.");
  }

  const cacheKey = `commits:${owner}/${name}:${defaultBranch}`;
  const cached = readCachedValue(cacheKey, COMMIT_CACHE_TTL);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const url = `${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/commits?sha=${encodeURIComponent(defaultBranch)}&per_page=30`;
  const payload = await getGitHubJson(url);
  if (!Array.isArray(payload)) {
    throw new Error("GitHub returned an unexpected commit history. Try again.");
  }

  const commits = payload
    .filter((commit) => typeof commit?.sha === "string" && /^[a-f0-9]{40,64}$/i.test(commit.sha))
    .slice(0, 30)
    .map((commit) => ({
      sha: commit.sha,
      date: commit.commit?.author?.date ?? commit.commit?.committer?.date ?? null,
      message: commit.commit?.message?.split(/\r?\n/, 1)[0]?.trim() || "(no commit message)",
    }));

  if (commits.length === 0) {
    throw new Error("No commits were found for this repository's default branch.");
  }

  const result = { commits };
  writeCachedValue(cacheKey, result);
  return { ...result, fromCache: false };
}

export async function fetchCommitSnapshot(repository, commitSha) {
  const { owner, repository: name } = repository ?? {};
  if (
    typeof owner !== "string" ||
    typeof name !== "string" ||
    typeof commitSha !== "string" ||
    !/^[a-f0-9]{40,64}$/i.test(commitSha)
  ) {
    throw new Error("GitHub returned an invalid commit ID for this history view.");
  }

  const cacheKey = `tree:${owner}/${name}:${commitSha}`;
  const cached = readCachedValue(cacheKey, TREE_CACHE_TTL);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const url = `${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`;
  const tree = await getGitHubJson(url);
  const result = getFilesFromTree(tree, true);
  writeCachedValue(cacheKey, result);
  return { ...result, fromCache: false };
}
