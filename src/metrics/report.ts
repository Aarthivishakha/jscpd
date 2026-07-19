import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MetricsReport } from "./types";

export function formatMetricsSummary(report: MetricsReport): string {
  const lines = [
    "Code Duplication Metrics Report",
    "================================",
    `Scan path: ${report.scanPath}`,
    `Generated: ${report.generatedAt}`,
    "",
    "Coverage Summary (7/7 metrics derived from JSCPD output)",
    "--------------------------------------------------------",
  ];

  for (const entry of Object.values(report.coverage)) {
    lines.push(`[${entry.status}] ${entry.metric}: ${JSON.stringify(entry.value)}`);
  }

  lines.push(
    "",
    "Detailed Metrics",
    "----------------",
    `Multi-Point Failure Probability: ${report.multiPointFailureProbability.score}%`,
    `Structural Cleanliness Score: ${report.structuralCleanlinessScore.score}/100`,
    `Test Suite Streamlining: ${report.testSuiteStreamlining.score}/100`,
    `Abstraction Potential (top score): ${report.abstractionPotential.score}`,
    `Regression Focus Mappings: ${report.regressionFocusMapping.mappings.length}`,
    `Synchronization Verification: ${report.synchronizationVerification.score}%`,
    `Cross-Commit Sync Verified: ${report.synchronizationVerification.verifiedAcrossCommits}`,
    `Synchronized Clone Groups: ${report.synchronizationVerification.synchronizedGroups}/${report.synchronizationVerification.totalGroups}`,
    `Redundant Locations: ${report.redundancyLocalization.locations.length}`,
  );

  for (const group of report.synchronizationVerification.groups) {
    lines.push(
      "",
      `Clone Group ${group.cloneGroupId}`,
      `  Status: ${group.status}`,
      `  Synchronized at HEAD: ${group.synchronizedAtHead}`,
      `  Synchronized across commits: ${group.synchronizedAcrossCommits}`,
    );
    if (group.driftDetails) {
      lines.push(`  Details: ${group.driftDetails}`);
    }
    if (group.driftEvents.length > 0) {
      lines.push(`  Drift events: ${group.driftEvents.length}`);
    }
  }

  return lines.join("\n");
}

export function writeMetricsReport(report: MetricsReport, outputDir = "report/metrics"): void {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "metrics-report.json"), JSON.stringify(report, null, 2));
  writeFileSync(join(outputDir, "metrics-report.txt"), formatMetricsSummary(report));
}
