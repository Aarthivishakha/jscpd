export interface JscpdFileLocation {
  name: string;
  start: number;
  end: number;
}

export interface JscpdDuplicatePair {
  format: string;
  lines: number;
  tokens: number;
  firstFile: JscpdFileLocation;
  secondFile: JscpdFileLocation;
}

export interface JscpdStatistics {
  clones: number;
  duplicatedLines: number;
  duplicatedTokens: number;
  lines: number;
  tokens: number;
  percentage: number;
  percentageTokens: number;
  sources: number;
}

export interface JscpdReport {
  duplicates: JscpdDuplicatePair[];
  statistics: {
    total: JscpdStatistics;
    detectionDate?: string;
  };
}

export interface CloneLocation {
  file: string;
  startLine: number;
  endLine: number;
}

export interface CloneGroup {
  id: string;
  format: string;
  lines: number;
  tokens: number;
  locations: CloneLocation[];
}

export interface RedundancyLocation {
  file: string;
  startLine: number;
  endLine: number;
  lines: number;
  tokens: number;
  cloneGroupId: string;
}

export interface MultiPointFailureResult {
  score: number;
  groups: Array<{
    cloneGroupId: string;
    instanceCount: number;
    probability: number;
    lines: number;
    locations: CloneLocation[];
  }>;
}

export interface StructuralCleanlinessResult {
  score: number;
  duplicationPercentage: number;
  duplicatedLines: number;
  totalLines: number;
}

export interface TestStreamliningResult {
  score: number;
  totalTestLines: number;
  duplicatedTestLines: number;
  duplicateTestBlocks: number;
  redundantMaintenanceEffort: number;
  testFiles: string[];
}

export interface AbstractionCandidate {
  rank: number;
  cloneGroupId: string;
  potentialScore: number;
  lines: number;
  tokens: number;
  instanceCount: number;
  locations: CloneLocation[];
}

export interface AbstractionPotentialResult {
  score: number;
  candidates: AbstractionCandidate[];
}

export interface RegressionFocusEntry {
  cloneGroupId: string;
  priority: number;
  sourceLocations: CloneLocation[];
  relatedTestFiles: string[];
  regressionRisk: "high" | "medium" | "low";
}

export interface RegressionFocusResult {
  mappings: RegressionFocusEntry[];
  highPriorityTests: string[];
}

export interface LocationSyncMetadata {
  file: string;
  startLine: number;
  endLine: number;
  fragmentHash: string;
  lastModifiedCommit: string;
  lastModifiedDate: string;
  lastModifiedSubject: string;
}

export interface SyncDriftEvent {
  commit: string;
  commitDate: string;
  modifiedFile: string;
  unsynchronizedFiles: string[];
  reason: string;
}

export interface SynchronizationGroupReport {
  cloneGroupId: string;
  synchronized: boolean;
  synchronizedAtHead: boolean;
  synchronizedAcrossCommits: boolean;
  status: "synchronized" | "drifted" | "historical_drift";
  locations: CloneLocation[];
  locationMetadata: LocationSyncMetadata[];
  driftEvents: SyncDriftEvent[];
  driftDetails?: string;
}

export interface SynchronizationVerificationReport {
  score: number;
  synchronizedGroups: number;
  desynchronizedGroups: number;
  totalGroups: number;
  verifiedAcrossCommits: boolean;
  crossCommitAnalysisDepth: number;
  groups: SynchronizationGroupReport[];
}

export interface RedundancyLocalizationResult {
  locations: RedundancyLocation[];
  totalCloneGroups: number;
}

export interface MetricsReport {
  generatedAt: string;
  scanPath: string;
  jscpdStatistics: JscpdStatistics;
  coverage: Record<
    string,
    {
      technique: string;
      classification: string;
      metric: string;
      status: "Fully Covered";
      value: unknown;
    }
  >;
  multiPointFailureProbability: MultiPointFailureResult;
  redundancyLocalization: RedundancyLocalizationResult;
  structuralCleanlinessScore: StructuralCleanlinessResult;
  testSuiteStreamlining: TestStreamliningResult;
  abstractionPotential: AbstractionPotentialResult;
  regressionFocusMapping: RegressionFocusResult;
  synchronizationVerification: SynchronizationVerificationReport;
}
