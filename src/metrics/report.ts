import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildJscpdExtendedReport, formatExtendedReportMarkdown } from "./full-report";
import type { JscpdReport, MetricsReport } from "./types";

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
    `Synchronization Formula: ${report.synchronizationVerification.synchronizationScoreFormula}`,
    `Cross-Commit Sync Verified: ${report.synchronizationVerification.verifiedAcrossCommits}`,
    `Behavioral Sync Verified: ${report.synchronizationVerification.verifiedBehaviorally}`,
    `Synchronized Clone Groups: ${report.synchronizationVerification.synchronizedGroups}/${report.synchronizationVerification.totalGroups}`,
    `Redundant Locations: ${report.redundancyLocalization.locations.length}`,
  );

  for (const group of report.synchronizationVerification.groups) {
    lines.push(
      "",
      `Clone Group ${group.cloneGroupId} — ${group.syncStatus}`,
      `  Status: ${group.status}`,
      `  Synchronized at HEAD: ${group.synchronizedAtHead}`,
      `  Synchronized across commits: ${group.synchronizedAcrossCommits}`,
      `  Behaviorally synchronized: ${group.behaviorallySynchronized}`,
      `  Changed clones: ${group.changedClones.join(", ") || "none"}`,
      `  Unchanged clones: ${group.unchangedClones.join(", ") || "none"}`,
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

export function writeMetricsReport(
  metrics: MetricsReport,
  jscpdReport: JscpdReport,
  outputDir = "report",
): void {
  const extended = buildJscpdExtendedReport(jscpdReport, metrics);

  mkdirSync(outputDir, { recursive: true });
  mkdirSync(join(outputDir, "metrics"), { recursive: true });

  writeFileSync(join(outputDir, "jscpd-report.json"), JSON.stringify(extended, null, 2));
  writeFileSync(join(outputDir, "jscpd-report.md"), formatExtendedReportMarkdown(extended));
  writeFileSync(
    join(outputDir, "metrics", "metrics-report.json"),
    JSON.stringify(metrics, null, 2),
  );
  writeFileSync(join(outputDir, "metrics", "metrics-report.txt"), formatMetricsSummary(metrics));
}
