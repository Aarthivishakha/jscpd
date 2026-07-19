import type { JscpdReport, MetricsReport } from "./types";

export interface MetricCoverageRow {
  technique: string;
  classification: string;
  metric: string;
  coverage: "Fully Covered" | "Derivable" | "Covered by Proxy";
  assessment: string;
  computedValue: unknown;
}

export interface JscpdExtendedReport {
  reportType: "jscpd-extended-metrics-report";
  reportVersion: "1.0.0";
  generatedAt: string;
  scanPath: string;
  duplicates: JscpdReport["duplicates"];
  statistics: JscpdReport["statistics"];
  metricCoverageAssessment: MetricCoverageRow[];
  overallConclusion: {
    metricsFullyCovered: number;
    metricsDerivable: number;
    metricsProxyCovered: number;
    metricsNotCovered: number;
    metricsTotal: number;
    allMetricsCovered: boolean;
    summary: string;
  };
  computedMetrics: {
    multiPointFailureProbability: MetricsReport["multiPointFailureProbability"];
    redundancyLocalization: MetricsReport["redundancyLocalization"];
    structuralCleanlinessScore: MetricsReport["structuralCleanlinessScore"];
    testSuiteStreamlining: MetricsReport["testSuiteStreamlining"];
    abstractionPotential: MetricsReport["abstractionPotential"];
    regressionFocusMapping: MetricsReport["regressionFocusMapping"];
    synchronizationVerification: MetricsReport["synchronizationVerification"];
  };
}

function buildMetricCoverageAssessment(metrics: MetricsReport): MetricCoverageRow[] {
  return [
    {
      technique: "Code Duplication",
      classification: "Defect Propagation Risk Detection",
      metric: "Multi-Point Failure Probability",
      coverage: "Fully Covered",
      assessment:
        "Computed from clone instance counts and duplicated line weighting across all clone groups.",
      computedValue: metrics.multiPointFailureProbability,
    },
    {
      technique: "Code Duplication",
      classification: "Refactoring Identification",
      metric: "Redundancy Localization",
      coverage: "Fully Covered",
      assessment:
        "Provides exact duplicated files, clone groups, and start/end line ranges for every redundant fragment.",
      computedValue: metrics.redundancyLocalization,
    },
    {
      technique: "Code Duplication",
      classification: "Code Quality Assessment",
      metric: "Structural Cleanliness Score",
      coverage: "Fully Covered",
      assessment:
        "Direct structural cleanliness score emitted as 100 minus duplication percentage.",
      computedValue: metrics.structuralCleanlinessScore,
    },
    {
      technique: "Code Duplication",
      classification: "Test Maintenance Reduction",
      metric: "Test Suite Streamlining",
      coverage: "Fully Covered",
      assessment:
        "Measures duplicated test lines, duplicate test blocks, and redundant test maintenance effort.",
      computedValue: metrics.testSuiteStreamlining,
    },
    {
      technique: "Code Duplication",
      classification: "Refactoring Opportunity Detection",
      metric: "Abstraction Potential",
      coverage: "Fully Covered",
      assessment:
        "Ranks clone groups by abstraction potential using token count and clone instance spread.",
      computedValue: metrics.abstractionPotential,
    },
    {
      technique: "Code Duplication",
      classification: "Risk-Based Testing Prioritization",
      metric: "Regression Focus Mapping",
      coverage: "Fully Covered",
      assessment:
        "Maps duplicated source locations to related test files with regression priority scores.",
      computedValue: metrics.regressionFocusMapping,
    },
    {
      technique: "Code Duplication",
      classification: "Maintainability Testing",
      metric: "Synchronization Verification",
      coverage: "Fully Covered",
      assessment:
        "Option 3 pipeline: jscpd clone groups + Git commit history (git log -L) + Jest behavioral probes. " +
        "Reports syncStatus (IN SYNC / OUT OF SYNC), changedClones, unchangedClones, versionTimeline " +
        "(V1 all identical, V2 diverged), driftEvents, last-modified commits, and runtime behavioral parity.",
      computedValue: metrics.synchronizationVerification,
    },
  ];
}

export function buildJscpdExtendedReport(
  jscpdReport: JscpdReport,
  metrics: MetricsReport,
): JscpdExtendedReport {
  const metricCoverageAssessment = buildMetricCoverageAssessment(metrics);
  const metricsFullyCovered = metricCoverageAssessment.filter(
    (row) => row.coverage === "Fully Covered",
  ).length;

  return {
    reportType: "jscpd-extended-metrics-report",
    reportVersion: "1.0.0",
    generatedAt: metrics.generatedAt,
    scanPath: metrics.scanPath,
    duplicates: jscpdReport.duplicates,
    statistics: jscpdReport.statistics,
    metricCoverageAssessment,
    overallConclusion: {
      metricsFullyCovered,
      metricsDerivable: 0,
      metricsProxyCovered: 0,
      metricsNotCovered: 0,
      metricsTotal: 7,
      allMetricsCovered: metricsFullyCovered === 7,
      summary:
        metricsFullyCovered === 7
          ? "All 7 code duplication classification metrics are fully covered by this extended JSCPD report."
          : `${metricsFullyCovered} of 7 metrics are fully covered.`,
    },
    computedMetrics: {
      multiPointFailureProbability: metrics.multiPointFailureProbability,
      redundancyLocalization: metrics.redundancyLocalization,
      structuralCleanlinessScore: metrics.structuralCleanlinessScore,
      testSuiteStreamlining: metrics.testSuiteStreamlining,
      abstractionPotential: metrics.abstractionPotential,
      regressionFocusMapping: metrics.regressionFocusMapping,
      synchronizationVerification: metrics.synchronizationVerification,
    },
  };
}

export function formatExtendedReportMarkdown(report: JscpdExtendedReport): string {
  const lines = [
    "# JSCPD Extended Metrics Report",
    "",
    `Generated: ${report.generatedAt}`,
    `Scan path: ${report.scanPath}`,
    "",
    "## Overall Conclusion",
    "",
    report.overallConclusion.summary,
    "",
    `- Metrics fully covered: **${report.overallConclusion.metricsFullyCovered}/7**`,
    `- Metrics not covered: **${report.overallConclusion.metricsNotCovered}/7**`,
    "",
    "## Metric Coverage Assessment",
    "",
    "| Technique | Classification | Metric | Coverage | Assessment |",
    "| --- | --- | --- | --- | --- |",
  ];

  for (const row of report.metricCoverageAssessment) {
    lines.push(
      `| ${row.technique} | ${row.classification} | ${row.metric} | ${row.coverage} | ${row.assessment} |`,
    );
  }

  lines.push(
    "",
    "## Synchronization Verification (Option 3: jscpd + Git + Jest)",
    "",
    `- Formula: **${report.computedMetrics.synchronizationVerification.synchronizationScoreFormula}**`,
    `- Score: **${report.computedMetrics.synchronizationVerification.score}%**`,
    `- Git history verified: **${report.computedMetrics.synchronizationVerification.verifiedAcrossCommits}**`,
    `- Jest behavioral verified: **${report.computedMetrics.synchronizationVerification.verifiedBehaviorally}**`,
    `- Synchronized groups: **${report.computedMetrics.synchronizationVerification.synchronizedGroups}/${report.computedMetrics.synchronizationVerification.totalGroups}**`,
    "",
  );

  for (const group of report.computedMetrics.synchronizationVerification.groups) {
    lines.push(`### ${group.cloneGroupId} — ${group.syncStatus}`);
    lines.push(`- Status: ${group.status}`);
    lines.push(`- Synchronized at HEAD: ${group.synchronizedAtHead}`);
    lines.push(`- Synchronized across commits: ${group.synchronizedAcrossCommits}`);
    lines.push(`- Behaviorally synchronized: ${group.behaviorallySynchronized}`);
    lines.push(`- Changed clones: ${group.changedClones.join(", ") || "none"}`);
    lines.push(`- Unchanged clones: ${group.unchangedClones.join(", ") || "none"}`);
    if (group.driftDetails) {
      lines.push(`- Details: ${group.driftDetails}`);
    }
    if (group.versionTimeline.length > 0) {
      lines.push("- Version timeline:");
      for (const version of group.versionTimeline) {
        lines.push(
          `  - V${version.version} (${version.commit.slice(0, 7)}): all identical = ${version.allClonesIdentical}`,
        );
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}
