import { describe, it, expect } from "@jest/globals";
import { analyzeDuplicationMetrics } from "./analyzer";
import { buildCloneGroups } from "./clone-groups";
import type { JscpdDuplicatePair } from "./types";

describe("buildCloneGroups", () => {
  it("merges duplicate pairs into clone groups", () => {
    const duplicates: JscpdDuplicatePair[] = [
      {
        format: "typescript",
        lines: 10,
        tokens: 80,
        firstFile: { name: "a.ts", start: 1, end: 10 },
        secondFile: { name: "b.ts", start: 1, end: 10 },
      },
      {
        format: "typescript",
        lines: 10,
        tokens: 80,
        firstFile: { name: "b.ts", start: 1, end: 10 },
        secondFile: { name: "c.ts", start: 1, end: 10 },
      },
    ];

    const groups = buildCloneGroups(duplicates);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.locations).toHaveLength(3);
  });
});

describe("analyzeDuplicationMetrics integration", () => {
  it("derives all seven metrics from the repository source tree", () => {
    const report = analyzeDuplicationMetrics("src");

    expect(Object.keys(report.coverage)).toHaveLength(7);
    expect(report.redundancyLocalization.locations.length).toBeGreaterThan(0);
    expect(report.structuralCleanlinessScore.score).toBeLessThanOrEqual(100);
    expect(report.synchronizationVerification.totalGroups).toBeGreaterThan(0);
    expect(report.synchronizationVerification.verifiedAcrossCommits).toBe(true);
    expect(report.synchronizationVerification.groups[0]?.locationMetadata).toBeDefined();
  });
});
