export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function bodyObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpError(400, 'Invalid body');
  }
  return value as Record<string, unknown>;
}

export function str(value: unknown, field: string, min = 1, max = 2000): string {
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new HttpError(400, `${field} length must be between ${min} and ${max}`);
  }
  return trimmed;
}

export function hex(value: unknown, field: string, fallback: string): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new HttpError(400, `${field} must be a hex color`);
  }
  return value;
}

export function oneOf<T extends string>(value: unknown, field: string, values: readonly T[], fallback: T): T {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw new HttpError(400, `Invalid ${field}`);
  }
  return value as T;
}
