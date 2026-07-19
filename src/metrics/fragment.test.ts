import { describe, it, expect } from "@jest/globals";
import { fragmentsMatch, isTestFile, relatedTestFiles } from "./fragment";

describe("fragment helpers", () => {
  it("detects test files", () => {
    expect(isTestFile("src/commands/info.test.ts")).toBe(true);
    expect(isTestFile("src/commands/info.ts")).toBe(false);
  });

  it("matches related test files by basename", () => {
    const tests = relatedTestFiles("src/commands/info.ts", [
      "src/commands/info.test.ts",
      "src/commands/greeting.test.ts",
    ]);
    expect(tests).toEqual(["src/commands/info.test.ts"]);
  });

  it("compares normalized fragments", () => {
    expect(fragmentsMatch("  const x = 1;\n", "const x = 1;")).toBe(true);
    expect(fragmentsMatch("const x = 1;", "const x = 2;")).toBe(false);
  });
});
