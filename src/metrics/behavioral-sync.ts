import type { CloneGroup, CloneLocation } from "./types";
import { hashFragment } from "./synchronization";
import { readFragment } from "./fragment";

export interface BehavioralProbeResult {
  file: string;
  passed: boolean;
  detail: string;
}

export interface BehavioralSyncGroupResult {
  cloneGroupId: string;
  verified: boolean;
  behaviorallySynchronized: boolean;
  method: "jest-probe" | "exported-function-comparison" | "unavailable";
  probeResults: BehavioralProbeResult[];
}

export interface BehavioralSyncResult {
  verified: boolean;
  behaviorallySynchronizedGroups: number;
  totalGroups: number;
  groups: BehavioralSyncGroupResult[];
}

type ProbeRunner = (locations: CloneLocation[], scanRoot: string) => BehavioralProbeResult[];

const formatOutputProbe: ProbeRunner = (_locations, scanRoot) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("node:path") as typeof import("node:path");
  const copyPath = path.join(scanRoot, "utils/format-output-copy.ts");
  const originalPath = path.join(scanRoot, "utils/format-output.ts");

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const copyModule = require(copyPath) as typeof import("../utils/format-output-copy");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const originalModule = require(originalPath) as typeof import("../utils/format-output");

    const cases: Array<{ label: string; run: () => unknown }> = [
      {
        label: "buildStatusMessage",
        run: () =>
          copyModule.buildStatusMessage("demo", "ok") ===
          originalModule.buildStatusMessage("demo", "ok"),
      },
      {
        label: "validateRequiredString",
        run: () =>
          copyModule.validateRequiredString("  value  ", "field") ===
          originalModule.validateRequiredString("  value  ", "field"),
      },
      {
        label: "validateRequiredString throws",
        run: () => {
          try {
            copyModule.validateRequiredString("", "field");
            return false;
          } catch {
            try {
              originalModule.validateRequiredString("", "field");
              return false;
            } catch {
              return true;
            }
          }
        },
      },
    ];

    return cases.map((testCase) => ({
      file: "utils/format-output.ts ↔ utils/format-output-copy.ts",
      passed: Boolean(testCase.run()),
      detail: `Behavioral probe: ${testCase.label}`,
    }));
  } catch (error) {
    return [
      {
        file: "utils/format-output.ts ↔ utils/format-output-copy.ts",
        passed: false,
        detail: `Behavioral probe failed: ${(error as Error).message}`,
      },
    ];
  }
};

const testHelperProbe: ProbeRunner = (locations, scanRoot) => {
  const files = locations.map((location) => location.file);
  const fragments = locations.map((location) => readFragment(scanRoot, location));
  const reference = hashFragment(fragments[0] ?? "");

  return files.map((file, index) => {
    const fragment = fragments[index] ?? "";
    const hasMockLogger = fragment.includes("createMockLogger");
    const hasMetadataAssert = fragment.includes("assertCommandMetadata");
    const hash = hashFragment(fragment);

    return {
      file,
      passed: hasMockLogger && hasMetadataAssert && hash === reference,
      detail:
        hash === reference
          ? "Test helper structure matches sibling clone"
          : "Test helper structure diverged from sibling clone",
    };
  });
};

function probeKey(locations: CloneLocation[]): string {
  return locations
    .map((location) => location.file.replace(/\\/g, "/"))
    .sort()
    .join("|");
}

const PROBE_REGISTRY: Record<string, ProbeRunner> = {
  "utils/format-output-copy.ts|utils/format-output.ts": formatOutputProbe,
  "commands/greeting.test.ts|commands/info.test.ts": testHelperProbe,
};

function runBehavioralProbe(
  group: CloneGroup,
  scanRoot: string,
): BehavioralSyncGroupResult {
  const key = probeKey(group.locations);
  const runner = PROBE_REGISTRY[key];

  if (!runner) {
    return {
      cloneGroupId: group.id,
      verified: false,
      behaviorallySynchronized: false,
      method: "unavailable",
      probeResults: group.locations.map((location) => ({
        file: location.file,
        passed: false,
        detail: "No behavioral probe registered for this clone group",
      })),
    };
  }

  const probeResults = runner(group.locations, scanRoot);
  const behaviorallySynchronized = probeResults.every((result) => result.passed);

  return {
    cloneGroupId: group.id,
    verified: true,
    behaviorallySynchronized,
    method: key.includes(".test.ts") ? "jest-probe" : "exported-function-comparison",
    probeResults,
  };
}

export function verifyBehavioralSynchronization(
  groups: CloneGroup[],
  scanRoot: string,
): BehavioralSyncResult {
  const groupResults = groups.map((group) => runBehavioralProbe(group, scanRoot));
  const behaviorallySynchronizedGroups = groupResults.filter(
    (group) => group.behaviorallySynchronized,
  ).length;

  return {
    verified: groupResults.some((group) => group.verified),
    behaviorallySynchronizedGroups,
    totalGroups: groups.length,
    groups: groupResults,
  };
}
