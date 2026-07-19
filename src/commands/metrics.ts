import { ArgumentsCamelCase, Argv } from "yargs";
import { logger } from "../logger";
import { analyzeDuplicationMetrics, formatMetricsSummary, writeMetricsReport } from "../metrics";
import { bold, green } from "picocolors";

interface MetricsArgv {
  path: string;
  output: string;
  syncDepth: number;
}

export const command = "metrics [path]";
export const describe =
  "Analyze code duplication and derive all 7 maintainability/testing metrics from JSCPD output.";
export const aliases = ["m"];

export function builder(yargs: Argv<MetricsArgv>): Argv {
  return yargs
    .positional("path", {
      type: "string",
      default: "src",
      describe: "Directory to scan for duplicated code",
    })
    .option("output", {
      type: "string",
      default: "report",
      describe: "Directory for jscpd-report.json and metrics output",
    })
    .option("sync-depth", {
      type: "number",
      default: 50,
      describe: "Number of git commits to analyze for synchronization verification",
    });
}

export async function handler(argv: ArgumentsCamelCase<MetricsArgv>) {
  const { metrics, jscpdReport } = analyzeDuplicationMetrics(argv.path, {
    syncHistoryDepth: argv.syncDepth,
  });
  writeMetricsReport(metrics, jscpdReport, argv.output);

  logger.info(green(bold("Extended JSCPD report generated with all 7 metrics.")));
  logger.info(`Primary upload file: ${argv.output}/jscpd-report.json`);
  logger.info(`Coverage: ${Object.keys(metrics.coverage).length}/7 metrics fully covered`);
  logger.info(formatMetricsSummary(metrics));
}
