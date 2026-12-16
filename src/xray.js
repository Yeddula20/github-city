function getSnapshotFiles(snapshot) {
  return new Map((snapshot?.files ?? []).map((file) => [file.path, file]));
}

export function rankXrayFiles(files, snapshots, limit = 5) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError("The X-Ray result limit must be a positive integer.");
  }

  const changesByPath = new Map(files.map((file) => [file.path, 0]));
  const snapshotFiles = snapshots.map(getSnapshotFiles);

  for (let index = 0; index < snapshotFiles.length - 1; index += 1) {
    const newer = snapshotFiles[index];
    const older = snapshotFiles[index + 1];
    const paths = new Set([...newer.keys(), ...older.keys()]);
    for (const path of paths) {
      const current = newer.get(path);
      const previous = older.get(path);
      const changed =
        !current ||
        !previous ||
        (current.sha && previous.sha
          ? current.sha !== previous.sha
          : current.size !== previous.size);
      if (changed && changesByPath.has(path)) {
        changesByPath.set(path, changesByPath.get(path) + 1);
      }
    }
  }

  return files
    .map((file) => {
      const changes = changesByPath.get(file.path) ?? 0;
      return {
        ...file,
        changes,
        score: Math.log2(1 + Math.max(file.size, 0)) * changes,
      };
    })
    .filter((file) => file.size > 0 && file.changes > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.changes - left.changes ||
        right.size - left.size ||
        left.path.localeCompare(right.path),
    )
    .slice(0, limit);
}

export async function resolveXraySnapshots({
  getRepository,
  getCommits,
  loadHistory,
  fetchSnapshots,
  demoSnapshots,
}) {
  if (!getRepository()) {
    return { snapshots: demoSnapshots, usedDemo: true };
  }
  if (getCommits().length === 0) {
    await loadHistory();
  }

  const repository = getRepository();
  if (!repository) {
    return { snapshots: demoSnapshots, usedDemo: true };
  }
  return {
    snapshots: await fetchSnapshots(repository, getCommits()),
    usedDemo: false,
  };
}
