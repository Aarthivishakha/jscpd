import { describe, it, expect } from "@jest/globals";
import * as original from "../utils/format-output";
import * as copy from "../utils/format-output-copy";

describe("clone behavioral synchronization probes", () => {
  it("format-output copies produce identical buildStatusMessage output", () => {
    expect(copy.buildStatusMessage("demo", "ok")).toBe(original.buildStatusMessage("demo", "ok"));
  });

  it("format-output copies produce identical validateRequiredString output", () => {
    expect(copy.validateRequiredString("  value  ", "field")).toBe(
      original.validateRequiredString("  value  ", "field"),
    );
  });

  it("format-output copies throw on empty validateRequiredString input", () => {
    expect(() => copy.validateRequiredString("", "field")).toThrow();
    expect(() => original.validateRequiredString("", "field")).toThrow();
  });
});
