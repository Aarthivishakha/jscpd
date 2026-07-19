import { logger } from "../logger";
import { bold, gray } from "picocolors";

export function formatCommandOutput(
  label: string,
  fields: Record<string, unknown>,
  showBox = false,
): void {
  logger.info(bold(label));
  for (const [key, value] of Object.entries(fields)) {
    logger.info(gray(key + ":"), value);
  }
  if (showBox) {
    logger.box(gray(bold("Summary:")), fields);
  }
}

export function validateRequiredString(value: string, fieldName: string): string {
  if (!value || value.trim().length === 0) {
    throw new Error(`${fieldName} is required and cannot be empty`);
  }
  return value.trim();
}

export function buildStatusMessage(name: string, status: "ok" | "warn" | "error"): string {
  const prefix = status === "ok" ? "[OK]" : status === "warn" ? "[WARN]" : "[ERROR]";
  return `${prefix} ${name} completed with status: ${status}`;
}
