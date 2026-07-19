import { describe, it, expect, beforeEach } from "@jest/globals";

function createMockLogger() {
  const logs: string[] = [];
  return {
    logs,
    info: (...args: unknown[]) => logs.push(args.map(String).join(" ")),
    error: (...args: unknown[]) => logs.push(args.map(String).join(" ")),
  };
}

function assertCommandMetadata(commandName: string, aliases: string[]) {
  expect(commandName.length).toBeGreaterThan(0);
  expect(aliases.every((alias) => alias.length > 0)).toBe(true);
}

describe("greeting command metadata", () => {
  let logger: ReturnType<typeof createMockLogger>;

  beforeEach(() => {
    logger = createMockLogger();
  });

  it("tracks logger output", () => {
    logger.info("greeting", "ready");
    assertCommandMetadata("greeting", ["g"]);
    expect(logger.logs).toContain("greeting ready");
  });
});
