import { describe, it, expect } from "@jest/globals";
import { buildJscpdExtendedReport } from "./full-report";
import type { JscpdReport, MetricsReport } from "./types";

const sampleJscpd: JscpdReport = {
  duplicates: [],
  statistics: {
    total: {
      clones: 0,
      duplicatedLines: 0,
      duplicatedTokens: 0,
      lines: 100,
      tokens: 500,
      percentage: 0,
      percentageTokens: 0,
      sources: 1,
    },
  },
};

const sampleMetrics: MetricsReport = {
  generatedAt: "2026-01-01T00:00:00.000Z",
  scanPath: "src",
  jscpdStatistics: sampleJscpd.statistics.total,
  coverage: {},
  multiPointFailureProbability: { score: 0, groups: [] },
  redundancyLocalization: { locations: [], totalCloneGroups: 0 },
  structuralCleanlinessScore: {
    score: 100,
    duplicationPercentage: 0,
    duplicatedLines: 0,
    totalLines: 100,
  },
  testSuiteStreamlining: {
    score: 100,
    totalTestLines: 0,
    duplicatedTestLines: 0,
    duplicateTestBlocks: 0,
    redundantMaintenanceEffort: 0,
    testFiles: [],
  },
  abstractionPotential: { score: 0, candidates: [] },
  regressionFocusMapping: { mappings: [], highPriorityTests: [] },
  synchronizationVerification: {
    score: 100,
    synchronizationScoreFormula: "(Synchronized Clone Groups / Total Clone Groups) × 100",
    synchronizedGroups: 0,
    desynchronizedGroups: 0,
    totalGroups: 0,
    verifiedAcrossCommits: true,
    verifiedBehaviorally: true,
    crossCommitAnalysisDepth: 50,
    groups: [],
  },
};

describe("buildJscpdExtendedReport", () => {
  it("marks synchronization verification as fully covered in the assessment table", () => {
    const report = buildJscpdExtendedReport(sampleJscpd, sampleMetrics);
    const syncRow = report.metricCoverageAssessment.find(
      (row) => row.metric === "Synchronization Verification",
    );

    expect(syncRow?.coverage).toBe("Fully Covered");
    expect(report.overallConclusion.allMetricsCovered).toBe(true);
    expect(report.overallConclusion.metricsNotCovered).toBe(0);
    expect(report.reportType).toBe("jscpd-extended-metrics-report");
  });
});
