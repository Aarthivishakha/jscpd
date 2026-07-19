import { describe, it, expect } from "@jest/globals";
import { join } from "node:path";
import { verifyBehavioralSynchronization } from "./behavioral-sync";
import type { CloneGroup } from "./types";

const scanRoot = join(process.cwd(), "src");

describe("verifyBehavioralSynchronization", () => {
  it("confirms identical utility clones behave the same at runtime", () => {
    const groups: CloneGroup[] = [
      {
        id: "clone-utils",
        format: "typescript",
        lines: 28,
        tokens: 200,
        locations: [
          { file: "utils/format-output.ts", startLine: 1, endLine: 28 },
          { file: "utils/format-output-copy.ts", startLine: 1, endLine: 28 },
        ],
      },
    ];

    const result = verifyBehavioralSynchronization(groups, scanRoot);
    expect(result.verified).toBe(true);
    expect(result.groups[0]?.behaviorallySynchronized).toBe(true);
  });
});
