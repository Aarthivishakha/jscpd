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
      default: "report/metrics",
      describe: "Directory for JSON and text metric reports",
    })
    .option("sync-depth", {
      type: "number",
      default: 50,
      describe: "Number of git commits to analyze for synchronization verification",
    });
}

export async function handler(argv: ArgumentsCamelCase<MetricsArgv>) {
  const report = analyzeDuplicationMetrics(argv.path, { syncHistoryDepth: argv.syncDepth });
  writeMetricsReport(report, argv.output);

  logger.info(green(bold("Duplication metrics analysis complete.")));
  logger.info(`Coverage: ${Object.keys(report.coverage).length}/7 metrics fully covered`);
  logger.info(`Reports written to ${argv.output}`);
  logger.info(formatMetricsSummary(report));
}
