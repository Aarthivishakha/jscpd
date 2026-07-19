import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fragmentsMatch, normalizeFragment, readFragment } from "./fragment";
import type {
  CloneGroup,
  CloneLocation,
  LocationSyncMetadata,
  SyncDriftEvent,
} from "./types";

export interface SynchronizationGroupResult {
  cloneGroupId: string;
  synchronizedAtHead: boolean;
  synchronizedAcrossCommits: boolean;
  status: "synchronized" | "drifted" | "historical_drift";
  locations: CloneLocation[];
  locationMetadata: LocationSyncMetadata[];
  driftEvents: SyncDriftEvent[];
  driftDetails?: string;
}

export interface SynchronizationVerificationResult {
  score: number;
  synchronizedGroups: number;
  desynchronizedGroups: number;
  totalGroups: number;
  verifiedAcrossCommits: boolean;
  crossCommitAnalysisDepth: number;
  groups: SynchronizationGroupResult[];
}

export interface SynchronizationOptions {
  repoRoot?: string;
  scanRoot: string;
  scanPathPrefix?: string;
  historyDepth?: number;
}

function hashFragment(fragment: string): string {
  return createHash("sha256").update(normalizeFragment(fragment)).digest("hex").slice(0, 12);
}

function toRepoPath(location: CloneLocation, scanPathPrefix: string): string {
  const normalized = location.file.replace(/\\/g, "/");
  if (!scanPathPrefix) {
    return normalized;
  }
  return `${scanPathPrefix.replace(/\\/g, "/")}/${normalized}`.replace(/\/+/g, "/");
}

function isGitRepository(repoRoot: string): boolean {
  try {
    execGit(["rev-parse", "--is-inside-work-tree"], repoRoot);
    return true;
  } catch {
    return false;
  }
}

function execGit(args: string[], cwd: string): string {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function lineRangeArg(location: CloneLocation, scanPathPrefix: string): string {
  return `${location.startLine},${location.endLine}:${toRepoPath(location, scanPathPrefix)}`;
}

function getLastModified(
  location: CloneLocation,
  scanRoot: string,
  repoRoot: string,
  scanPathPrefix: string,
): LocationSyncMetadata {
  const fragment = readFragment(scanRoot, location);
  const base = {
    file: location.file,
    startLine: location.startLine,
    endLine: location.endLine,
    fragmentHash: hashFragment(fragment),
  };

  try {
    const output = execGit(
      ["log", "-1", "--format=%H|%cI|%s", `-L${lineRangeArg(location, scanPathPrefix)}`],
      repoRoot,
    );
    const separator = output.indexOf("|");
    const secondSeparator = output.indexOf("|", separator + 1);
    if (separator === -1 || secondSeparator === -1) {
      return {
        ...base,
        lastModifiedCommit: "unknown",
        lastModifiedDate: "unknown",
        lastModifiedSubject: "unknown",
      };
    }

    return {
      ...base,
      lastModifiedCommit: output.slice(0, separator),
      lastModifiedDate: output.slice(separator + 1, secondSeparator),
      lastModifiedSubject: output.slice(secondSeparator + 1),
    };
  } catch {
    return {
      ...base,
      lastModifiedCommit: "unknown",
      lastModifiedDate: "unknown",
      lastModifiedSubject: "unknown",
    };
  }
}

function readFragmentAtCommit(
  repoRoot: string,
  commit: string,
  location: CloneLocation,
  scanPathPrefix: string,
): string | null {
  try {
    const file = toRepoPath(location, scanPathPrefix);
    const content = execGit(["show", `${commit}:${file}`], repoRoot);
    const lines = content.split(/\r?\n/);
    return lines.slice(location.startLine - 1, location.endLine).join("\n");
  } catch {
    return null;
  }
}

function getCommitsForRange(
  location: CloneLocation,
  repoRoot: string,
  scanPathPrefix: string,
  depth: number,
): Array<{ commit: string; date: string }> {
  try {
    const output = execGit(
      [
        "log",
        `--max-count=${depth}`,
        "--format=%H|%cI",
        `-L${lineRangeArg(location, scanPathPrefix)}`,
      ],
      repoRoot,
    );
    if (!output) {
      return [];
    }

    return output.split("\n").flatMap((line) => {
      const separator = line.indexOf("|");
      if (separator === -1) {
        return [];
      }
      return [{ commit: line.slice(0, separator), date: line.slice(separator + 1) }];
    });
  } catch {
    return [];
  }
}

function locationLabel(location: CloneLocation): string {
  return `${location.file}:${location.startLine}-${location.endLine}`;
}

function detectDriftEvents(
  group: CloneGroup,
  repoRoot: string,
  scanPathPrefix: string,
  depth: number,
): SyncDriftEvent[] {
  const events: SyncDriftEvent[] = [];
  const commitMap = new Map<string, { date: string; locations: CloneLocation[] }>();

  for (const location of group.locations) {
    for (const entry of getCommitsForRange(location, repoRoot, scanPathPrefix, depth)) {
      const existing = commitMap.get(entry.commit) ?? { date: entry.date, locations: [] };
      existing.locations.push(location);
      commitMap.set(entry.commit, existing);
    }
  }

  const sortedCommits = [...commitMap.entries()].sort((a, b) => a[1].date.localeCompare(b[1].date));

  for (const [commit, meta] of sortedCommits) {
    const available = group.locations
      .map((location) => ({
        location,
        fragment: readFragmentAtCommit(repoRoot, commit, location, scanPathPrefix),
      }))
      .filter(
        (entry): entry is { location: CloneLocation; fragment: string } => entry.fragment !== null,
      );

    if (available.length < 2) {
      continue;
    }

    const reference = normalizeFragment(available[0]?.fragment ?? "");
    const outOfSync = available.filter(
      (entry) => !fragmentsMatch(reference, entry.fragment),
    );

    if (outOfSync.length === 0) {
      continue;
    }

    const modifiedFiles = [...new Set(meta.locations.map((location) => location.file))];

    events.push({
      commit,
      commitDate: meta.date,
      modifiedFile: modifiedFiles[0] ?? "unknown",
      unsynchronizedFiles: [...new Set(outOfSync.map((entry) => entry.location.file))],
      reason: `Duplicate fragments diverged in commit ${commit.slice(0, 7)}`,
    });
  }

  return dedupeDriftEvents(events);
}

function dedupeDriftEvents(events: SyncDriftEvent[]): SyncDriftEvent[] {
  const seen = new Set<string>();
  return events.filter((event) => {
    const key = `${event.commit}:${event.modifiedFile}:${event.unsynchronizedFiles.join(",")}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function unresolvedDriftAtHead(group: CloneGroup, scanRoot: string): boolean {
  const fragments = group.locations.map((location) => readFragment(scanRoot, location));
  const reference = fragments[0] ?? "";
  return !fragments.every((fragment) => fragmentsMatch(reference, fragment));
}

export function verifySynchronization(
  groups: CloneGroup[],
  options: SynchronizationOptions,
): SynchronizationVerificationResult {
  const repoRoot = options.repoRoot ?? process.cwd();
  const historyDepth = options.historyDepth ?? 50;
  const scanPathPrefix = options.scanPathPrefix ?? "";
  const gitAvailable = isGitRepository(repoRoot);

  const groupResults: SynchronizationGroupResult[] = groups.map((group) => {
    const locationMetadata = group.locations.map((location) =>
      getLastModified(location, options.scanRoot, repoRoot, scanPathPrefix),
    );
    const synchronizedAtHead = !unresolvedDriftAtHead(group, options.scanRoot);
    const driftEvents = gitAvailable
      ? detectDriftEvents(group, repoRoot, scanPathPrefix, historyDepth)
      : [];

    const lastCommits = new Set(
      locationMetadata
        .map((location) => location.lastModifiedCommit)
        .filter((commit) => commit !== "unknown"),
    );
    const sameModificationCommit = lastCommits.size <= 1;
    const synchronizedAcrossCommits =
      gitAvailable && synchronizedAtHead && driftEvents.length === 0 && sameModificationCommit;

    let status: SynchronizationGroupResult["status"] = "synchronized";
    if (!synchronizedAtHead) {
      status = "drifted";
    } else if (gitAvailable && driftEvents.length > 0) {
      status = "historical_drift";
    }

    const driftDetails = !synchronizedAtHead
      ? `Copies of ${group.id} differ at HEAD: ${group.locations.map(locationLabel).join(", ")}`
      : driftEvents.length > 0
        ? `Historical desync detected across ${driftEvents.length} commit(s) for ${group.id}`
        : undefined;

    return {
      cloneGroupId: group.id,
      synchronizedAtHead,
      synchronizedAcrossCommits,
      status,
      locations: group.locations,
      locationMetadata,
      driftEvents,
      driftDetails,
    };
  });

  const synchronizedGroups = groupResults.filter(
    (group) => group.synchronizedAtHead && group.synchronizedAcrossCommits,
  ).length;
  const totalGroups = groupResults.length;
  const score =
    totalGroups === 0 ? 100 : Number(((synchronizedGroups / totalGroups) * 100).toFixed(2));

  return {
    score,
    synchronizedGroups,
    desynchronizedGroups: totalGroups - synchronizedGroups,
    totalGroups,
    verifiedAcrossCommits: gitAvailable,
    crossCommitAnalysisDepth: historyDepth,
    groups: groupResults,
  };
}

export { hashFragment };
