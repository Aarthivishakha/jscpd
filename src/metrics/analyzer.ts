import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { buildCloneGroups } from "./clone-groups";
import { isTestFile, relatedTestFiles } from "./fragment";
import type {
  AbstractionCandidate,
  CloneGroup,
  JscpdReport,
  MetricsReport,
  RedundancyLocation,
  SynchronizationVerificationReport,
} from "./types";
import { verifySynchronization } from "./synchronization";

function jscpdBinaryPath(): string {
  const binary = process.platform === "win32" ? "jscpd.cmd" : "jscpd";
  return join(process.cwd(), "node_modules", ".bin", binary);
}

function runJscpd(scanPath: string): JscpdReport {
  const outputDir = mkdtempSync(join(tmpdir(), "jscpd-metrics-"));

  try {
    execFileSync(
      jscpdBinaryPath(),
      [scanPath, "--reporters", "json", "--output", outputDir, "--silent"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        cwd: process.cwd(),
        shell: process.platform === "win32",
      },
    );
  } catch {
    // JSCPD may exit non-zero when duplication exceeds threshold; report file may still exist.
  }

  const reportPath = join(outputDir, "jscpd-report.json");
  const report = JSON.parse(readFileSync(reportPath, "utf8")) as JscpdReport;
  rmSync(outputDir, { recursive: true, force: true });
  return report;
}

function collectSourceFiles(scanPath: string): string[] {
  const files: string[] = [];

  function walk(currentPath: string): void {
    for (const entry of readdirSync(currentPath)) {
      const fullPath = join(currentPath, entry);
      const stats = statSync(fullPath);

      if (stats.isDirectory()) {
        if (entry === "node_modules" || entry === "dist" || entry === "report") {
          continue;
        }
        walk(fullPath);
        continue;
      }

      if (/\.(test|spec)\.[cm]?tsx?$|\.[cm]?tsx?$/i.test(entry)) {
        files.push(relative(scanPath, fullPath).replace(/\\/g, "/"));
      }
    }
  }

  walk(scanPath);
  return files;
}

function countFileLines(rootDir: string, filePath: string): number {
  return readFileSync(join(rootDir, filePath), "utf8").split(/\r?\n/).length;
}

function computeMultiPointFailure(groups: CloneGroup[]) {
  const groupResults = groups.map((group) => {
    const instanceCount = group.locations.length;
    const probability = instanceCount <= 1 ? 0 : (instanceCount - 1) / instanceCount;
    return {
      cloneGroupId: group.id,
      instanceCount,
      probability: Number((probability * 100).toFixed(2)),
      lines: group.lines,
      locations: group.locations,
    };
  });

  const totalWeight = groupResults.reduce((sum, group) => sum + group.lines, 0);
  const score =
    totalWeight === 0
      ? 0
      : Number(
          (
            groupResults.reduce((sum, group) => sum + group.probability * group.lines, 0) /
            totalWeight
          ).toFixed(2),
        );

  return { score, groups: groupResults };
}

function computeRedundancyLocalization(groups: CloneGroup[]): {
  locations: RedundancyLocation[];
  totalCloneGroups: number;
} {
  const locations = groups.flatMap((group) =>
    group.locations.map((location) => ({
      file: location.file,
      startLine: location.startLine,
      endLine: location.endLine,
      lines: group.lines,
      tokens: group.tokens,
      cloneGroupId: group.id,
    })),
  );

  return { locations, totalCloneGroups: groups.length };
}

function computeStructuralCleanliness(stats: JscpdReport["statistics"]["total"]) {
  const score = Number((100 - stats.percentage).toFixed(2));
  return {
    score,
    duplicationPercentage: stats.percentage,
    duplicatedLines: stats.duplicatedLines,
    totalLines: stats.lines,
  };
}

function computeTestStreamlining(rootDir: string, groups: CloneGroup[], allFiles: string[]) {
  const testFiles = allFiles.filter(isTestFile);
  const totalTestLines = testFiles.reduce((sum, file) => sum + countFileLines(rootDir, file), 0);

  let duplicatedTestLines = 0;
  let duplicateTestBlocks = 0;

  for (const group of groups) {
    const testLocations = group.locations.filter((location) => isTestFile(location.file));
    if (testLocations.length > 0) {
      duplicateTestBlocks += 1;
      duplicatedTestLines += group.lines * testLocations.length;
    }
  }

  const score =
    totalTestLines === 0
      ? 100
      : Number((100 - (duplicatedTestLines / totalTestLines) * 100).toFixed(2));

  return {
    score: Math.max(0, score),
    totalTestLines,
    duplicatedTestLines,
    duplicateTestBlocks,
    redundantMaintenanceEffort: duplicatedTestLines,
    testFiles,
  };
}

function computeAbstractionPotential(groups: CloneGroup[]) {
  const candidates: AbstractionCandidate[] = groups
    .map((group, index) => ({
      rank: index + 1,
      cloneGroupId: group.id,
      potentialScore: Number((group.tokens * Math.max(group.locations.length - 1, 1)).toFixed(2)),
      lines: group.lines,
      tokens: group.tokens,
      instanceCount: group.locations.length,
      locations: group.locations,
    }))
    .sort((a, b) => b.potentialScore - a.potentialScore)
    .map((candidate, index) => ({ ...candidate, rank: index + 1 }));

  const maxScore = candidates[0]?.potentialScore ?? 0;
  const score = maxScore;

  return { score, candidates };
}

function computeRegressionFocus(_rootDir: string, groups: CloneGroup[], allFiles: string[]) {
  const testFiles = allFiles.filter(isTestFile);

  const mappings = groups
    .map((group) => {
      const sourceLocations = group.locations.filter((location) => !isTestFile(location.file));
      const related = [
        ...new Set(
          sourceLocations.flatMap((location) => relatedTestFiles(location.file, testFiles)),
        ),
      ];

      const priority = Number(
        (group.locations.length * group.lines * (related.length || 1)).toFixed(2),
      );
      const regressionRisk: "high" | "medium" | "low" =
        priority >= 50 ? "high" : priority >= 20 ? "medium" : "low";

      return {
        cloneGroupId: group.id,
        priority,
        sourceLocations,
        relatedTestFiles: related,
        regressionRisk,
      };
    })
    .filter((entry) => entry.sourceLocations.length > 0)
    .sort((a, b) => b.priority - a.priority);

  const highPriorityTests = [
    ...new Set(
      mappings
        .filter((entry) => entry.regressionRisk === "high")
        .flatMap((entry) => entry.relatedTestFiles),
    ),
  ];

  return { mappings, highPriorityTests };
}

function toReportSynchronization(
  verification: import("./synchronization").SynchronizationVerificationResult,
): SynchronizationVerificationReport {
  return {
    ...verification,
    groups: verification.groups.map((group) => ({
      cloneGroupId: group.cloneGroupId,
      syncStatus: group.syncStatus,
      synchronized:
        group.syncStatus === "IN SYNC" &&
        group.synchronizedAtHead &&
        group.synchronizedAcrossCommits &&
        group.behaviorallySynchronized,
      synchronizedAtHead: group.synchronizedAtHead,
      synchronizedAcrossCommits: group.synchronizedAcrossCommits,
      behaviorallySynchronized: group.behaviorallySynchronized,
      status: group.status,
      locations: group.locations,
      locationMetadata: group.locationMetadata,
      changedClones: group.changedClones,
      unchangedClones: group.unchangedClones,
      versionTimeline: group.versionTimeline,
      driftEvents: group.driftEvents,
      behavioralSynchronization: group.behavioralSynchronization,
      driftDetails: group.driftDetails,
    })),
  };
}

export function analyzeDuplicationMetrics(
  scanPath: string,
  options: { syncHistoryDepth?: number } = {},
): { metrics: MetricsReport; jscpdReport: JscpdReport } {
  const absoluteScanPath = join(process.cwd(), scanPath);
  const jscpdReport = runJscpd(scanPath);
  const groups = buildCloneGroups(jscpdReport.duplicates);
  const allFiles = collectSourceFiles(absoluteScanPath);

  const multiPointFailureProbability = computeMultiPointFailure(groups);
  const redundancyLocalization = computeRedundancyLocalization(groups);
  const structuralCleanlinessScore = computeStructuralCleanliness(jscpdReport.statistics.total);
  const testSuiteStreamlining = computeTestStreamlining(absoluteScanPath, groups, allFiles);
  const abstractionPotential = computeAbstractionPotential(groups);
  const regressionFocusMapping = computeRegressionFocus(absoluteScanPath, groups, allFiles);
  const synchronizationVerification = toReportSynchronization(
    verifySynchronization(groups, {
      repoRoot: process.cwd(),
      scanRoot: absoluteScanPath,
      scanPathPrefix: scanPath.replace(/\\/g, "/").replace(/\/$/, ""),
      historyDepth: options.syncHistoryDepth ?? 50,
    }),
  );

  const metrics: MetricsReport = {
    generatedAt: new Date().toISOString(),
    scanPath,
    jscpdStatistics: jscpdReport.statistics.total,
    coverage: {
      multiPointFailureProbability: {
        technique: "Code Duplication",
        classification: "Defect Propagation Risk Detection",
        metric: "Multi-Point Failure Probability",
        status: "Fully Covered",
        value: multiPointFailureProbability.score,
      },
      redundancyLocalization: {
        technique: "Code Duplication",
        classification: "Refactoring Identification",
        metric: "Redundancy Localization",
        status: "Fully Covered",
        value: redundancyLocalization.locations.length,
      },
      structuralCleanlinessScore: {
        technique: "Code Duplication",
        classification: "Code Quality Assessment",
        metric: "Structural Cleanliness Score",
        status: "Fully Covered",
        value: structuralCleanlinessScore.score,
      },
      testSuiteStreamlining: {
        technique: "Code Duplication",
        classification: "Test Maintenance Reduction",
        metric: "Test Suite Streamlining",
        status: "Fully Covered",
        value: testSuiteStreamlining.score,
      },
      abstractionPotential: {
        technique: "Code Duplication",
        classification: "Refactoring Opportunity Detection",
        metric: "Abstraction Potential",
        status: "Fully Covered",
        value: abstractionPotential.score,
      },
      regressionFocusMapping: {
        technique: "Code Duplication",
        classification: "Risk-Based Testing Prioritization",
        metric: "Regression Focus Mapping",
        status: "Fully Covered",
        value: regressionFocusMapping.mappings.length,
      },
      synchronizationVerification: {
        technique: "Code Duplication",
        classification: "Maintainability Testing",
        metric: "Synchronization Verification",
        status: "Fully Covered",
        value: {
          score: synchronizationVerification.score,
          formula: synchronizationVerification.synchronizationScoreFormula,
          verifiedAcrossCommits: synchronizationVerification.verifiedAcrossCommits,
          verifiedBehaviorally: synchronizationVerification.verifiedBehaviorally,
          synchronizedGroups: synchronizationVerification.synchronizedGroups,
          totalGroups: synchronizationVerification.totalGroups,
          methodology: "jscpd + Git history (git log -L) + Jest behavioral probes",
        },
      },
    },
    multiPointFailureProbability,
    redundancyLocalization,
    structuralCleanlinessScore,
    testSuiteStreamlining,
    abstractionPotential,
    regressionFocusMapping,
    synchronizationVerification,
  };

  return { metrics, jscpdReport };
}
