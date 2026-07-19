import { describe, it, expect } from "@jest/globals";
import { join } from "node:path";
import { hashFragment, verifySynchronization } from "./synchronization";
import type { CloneGroup } from "./types";

const scanRoot = join(process.cwd(), "src");

describe("hashFragment", () => {
  it("returns stable hashes for normalized fragments", () => {
    const first = hashFragment("  const x = 1;\n");
    const second = hashFragment("const x = 1;");
    expect(first).toBe(second);
  });
});

describe("verifySynchronization", () => {
  it("reports cross-commit verification metadata for synchronized clone groups", () => {
    const groups: CloneGroup[] = [
      {
        id: "clone-1",
        format: "typescript",
        lines: 28,
        tokens: 200,
        locations: [
          { file: "utils/format-output.ts", startLine: 1, endLine: 28 },
          { file: "utils/format-output-copy.ts", startLine: 1, endLine: 28 },
        ],
      },
    ];

    const result = verifySynchronization(groups, {
      repoRoot: process.cwd(),
      scanRoot,
      scanPathPrefix: "src",
      historyDepth: 10,
    });

    expect(result.verifiedAcrossCommits).toBe(true);
    expect(result.groups[0]?.synchronizedAtHead).toBe(true);
    expect(result.groups[0]?.synchronizedAcrossCommits).toBe(true);
    expect(result.groups[0]?.syncStatus).toBe("IN SYNC");
    expect(result.groups[0]?.versionTimeline.length).toBeGreaterThan(0);
    expect(result.verifiedBehaviorally).toBe(true);
    expect(result.groups[0]?.locationMetadata).toHaveLength(2);
    expect(result.groups[0]?.locationMetadata[0]?.lastModifiedCommit).toMatch(/^[0-9a-f]{40}$/);
  });

  it("detects drift when duplicate fragments differ at HEAD", () => {
    const groups: CloneGroup[] = [
      {
        id: "clone-test",
        format: "typescript",
        lines: 17,
        tokens: 143,
        locations: [
          { file: "commands/info.test.ts", startLine: 1, endLine: 17 },
          { file: "commands/greeting.test.ts", startLine: 1, endLine: 17 },
        ],
      },
    ];

    const result = verifySynchronization(groups, {
      repoRoot: process.cwd(),
      scanRoot,
      scanPathPrefix: "src",
      historyDepth: 10,
    });

    const group = result.groups[0];
    expect(group?.synchronizedAtHead).toBe(false);
    expect(group?.syncStatus).toBe("OUT OF SYNC");
    expect((group?.changedClones.length ?? 0) + (group?.unchangedClones.length ?? 0)).toBeGreaterThan(
      0,
    );
    expect(result.groups[0]?.synchronizedAcrossCommits).toBe(false);
    expect(result.groups[0]?.status).toBe("drifted");
  });
});
