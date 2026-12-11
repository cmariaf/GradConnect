const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Throws a friendly error for malformed ids (instead of a database error). */
export function assertUuid(...values: unknown[]): void {
  for (const v of values) if (!isUuid(v)) throw new Error("Invalid identifier.");
}
