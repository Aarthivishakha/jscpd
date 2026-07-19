export * from "./types";
export { analyzeDuplicationMetrics } from "./analyzer";
export { buildJscpdExtendedReport, formatExtendedReportMarkdown } from "./full-report";
export { formatMetricsSummary, writeMetricsReport } from "./report";
export { verifyBehavioralSynchronization } from "./behavioral-sync";
export { verifySynchronization } from "./synchronization";
