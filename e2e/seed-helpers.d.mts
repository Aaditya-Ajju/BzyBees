export const DEFAULT_E2E_MONGO_URI: string;
export function getSafeE2eMongoUri(rawUri?: string): string;
export function generateRunId(): string;
export function getSeedMetadataPath(runId: string, baseDir?: string): string;
export function buildSeedIdentities(runId: string): {
  runId: string;
  emails: {
    customer: string;
    vendor: string;
    partner: string;
    ops: string;
  };
  vendorName: string;
  itemName: string;
};
export function cleanupRunRecords(
  models: Record<string, unknown>,
  scope: {
    emails?: Record<string, string>;
    vendorId?: string;
    vendorName?: string;
  },
): Promise<void>;
