export interface CommandReceipt {
  id: string;
  version: number;
  workflowStatus: string;
  resultRefs: Array<{ documentType: string; documentId: string }>;
  decisionId?: string;
}

export function refOf(
  result: CommandReceipt,
  documentType: "goods_receipts" | "custody_receipts",
) {
  return result.resultRefs?.find((ref) => ref.documentType === documentType)
    ?.documentId;
}

export function commandConflict(error: unknown) {
  return Boolean(error && typeof error === "object" && (
    ("status" in error && error.status === 409) ||
    ("originalStatus" in error && error.originalStatus === 409)
  ));
}

export function uncertainCommand(error: unknown) {
  if (!error || typeof error !== "object" || !("status" in error)) return true;
  const status =
    typeof error.status === "number"
      ? error.status
      : "originalStatus" in error
        ? error.originalStatus
        : undefined;
  return (
    typeof status !== "number" ||
    status < 400 ||
    status === 408 ||
    status >= 500
  );
}

export function commandError(error: unknown, fallback: string) {
  if (
    error &&
    typeof error === "object" &&
    "data" in error &&
    error.data &&
    typeof error.data === "object" &&
    "message" in error.data &&
    typeof error.data.message === "string"
  )
    return error.data.message;
  return fallback;
}
