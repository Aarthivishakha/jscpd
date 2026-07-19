import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CloneLocation } from "./types";

export function readFragment(rootDir: string, location: CloneLocation): string {
  const absolutePath = join(rootDir, location.file);
  const lines = readFileSync(absolutePath, "utf8").split(/\r?\n/);
  return lines.slice(location.startLine - 1, location.endLine).join("\n");
}

export function normalizeFragment(fragment: string): string {
  return fragment
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

export function fragmentsMatch(a: string, b: string): boolean {
  return normalizeFragment(a) === normalizeFragment(b);
}

export function isTestFile(filePath: string): boolean {
  return /\.(test|spec)\.[cm]?tsx?$/i.test(filePath);
}

export function relatedTestFiles(sourceFile: string, allTestFiles: string[]): string[] {
  const normalized = sourceFile.replace(/\\/g, "/");
  const baseName =
    normalized
      .split("/")
      .pop()
      ?.replace(/\.[cm]?tsx?$/, "") ?? "";
  const directory = normalized.includes("/")
    ? normalized.slice(0, normalized.lastIndexOf("/"))
    : "";

  const directMatches = allTestFiles.filter((testFile) => {
    const testBase =
      testFile
        .split("/")
        .pop()
        ?.replace(/\.(test|spec)\.[cm]?tsx?$/, "") ?? "";
    return testBase === baseName;
  });

  if (directMatches.length > 0) {
    return directMatches;
  }

  return allTestFiles.filter((testFile) => testFile.startsWith(directory));
}
