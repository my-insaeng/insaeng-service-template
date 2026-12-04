export interface Note {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
}

export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 200;

export class NotFound extends Error {
  override readonly name = "NotFound";

  constructor(readonly noteId: string) {
    super(`Note ${noteId} not found`);
  }
}

export class Forbidden extends Error {
  override readonly name = "Forbidden";

  constructor(
    readonly noteId: string,
    readonly actorId: string,
  ) {
    super(`User ${actorId} may not change note ${noteId}`);
  }
}

export class Invalid extends Error {
  override readonly name = "Invalid";

  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Trims surrounding whitespace, then requires 1 to 200 characters. Length is
 * counted in Unicode code points, matching Postgres `char_length`.
 */
export function normalizeTitle(title: string): string {
  const trimmed = title.trim();
  // Code points, not graphemes, so the limit agrees with a database length check.
  const length = Array.from(trimmed).length;
  if (length < TITLE_MIN_LENGTH || length > TITLE_MAX_LENGTH) {
    throw new Invalid(
      "title",
      `Title must be ${String(TITLE_MIN_LENGTH)} to ${String(TITLE_MAX_LENGTH)} characters after trimming`,
    );
  }
  return trimmed;
}
