import type { Context } from "hono";
import {
  Forbidden,
  Invalid,
  NotFound,
} from "../../../domain/notes/note-entity.js";
import {
  ProblemException,
  problemErrorHandler,
} from "../problem-error-handler.js";

function toProblemException(error: Error): ProblemException | undefined {
  if (error instanceof Invalid) {
    return new ProblemException(400, error.message, [
      { path: error.field, message: error.message },
    ]);
  }
  if (error instanceof Forbidden) {
    return new ProblemException(403, error.message);
  }
  if (error instanceof NotFound) {
    return new ProblemException(404, error.message);
  }
  return undefined;
}

export function notesErrorHandler(error: Error, c: Context): Response {
  const exception = toProblemException(error);
  if (exception === undefined) {
    throw error;
  }
  return problemErrorHandler(exception, c);
}
