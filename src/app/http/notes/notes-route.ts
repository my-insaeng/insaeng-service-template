import { OpenAPIHono, createRoute } from "@hono/zod-openapi";
import type { Context } from "hono";
import {
  Forbidden,
  Invalid,
  NotFound,
  type Note,
} from "../../../domain/notes/note-entity.js";
import type { CreateNoteInput } from "../../../domain/notes/use-cases/create-note-use-case.js";
import type { RemoveNoteInput } from "../../../domain/notes/use-cases/remove-note-use-case.js";
import {
  CallerHeadersSchema,
  callerHeader,
  requireCaller,
  unauthorizedResponse,
} from "../caller.js";
import { problem, problemResponse, validationProblemHook } from "../problem.js";
import {
  CreateNoteBodySchema,
  NoteIdParamsSchema,
  NoteListSchema,
  NoteSchema,
  toNoteResponse,
} from "./notes-schemas.js";

export interface NotesUseCases {
  create(input: CreateNoteInput): Promise<Note>;
  list(ownerId: string): Promise<Note[]>;
  get(id: string): Promise<Note>;
  remove(input: RemoveNoteInput): Promise<void>;
}

export interface NotesRouteDeps {
  notes: NotesUseCases;
}

const unexpected = problemResponse("Unexpected error");

const createNoteRoute = createRoute({
  method: "post",
  path: "/notes",
  tags: ["notes"],
  summary: "Create a note owned by the caller",
  middleware: requireCaller,
  request: {
    headers: CallerHeadersSchema,
    body: {
      required: true,
      content: { "application/json": { schema: CreateNoteBodySchema } },
    },
  },
  responses: {
    201: {
      description: "The created note",
      content: { "application/json": { schema: NoteSchema } },
    },
    400: problemResponse("Invalid note"),
    401: unauthorizedResponse,
    500: unexpected,
  },
});

const listNotesRoute = createRoute({
  method: "get",
  path: "/notes",
  tags: ["notes"],
  summary: "List the caller's notes, newest first",
  middleware: requireCaller,
  request: { headers: CallerHeadersSchema },
  responses: {
    200: {
      description: "The caller's notes",
      content: { "application/json": { schema: NoteListSchema } },
    },
    401: unauthorizedResponse,
    500: unexpected,
  },
});

const getNoteRoute = createRoute({
  method: "get",
  path: "/notes/{id}",
  tags: ["notes"],
  summary: "Get a note by id",
  middleware: requireCaller,
  request: { headers: CallerHeadersSchema, params: NoteIdParamsSchema },
  responses: {
    200: {
      description: "The note",
      content: { "application/json": { schema: NoteSchema } },
    },
    401: unauthorizedResponse,
    404: problemResponse("Note not found"),
    500: unexpected,
  },
});

const removeNoteRoute = createRoute({
  method: "delete",
  path: "/notes/{id}",
  tags: ["notes"],
  summary: "Delete a note owned by the caller",
  middleware: requireCaller,
  request: { headers: CallerHeadersSchema, params: NoteIdParamsSchema },
  responses: {
    204: { description: "The note was deleted" },
    401: unauthorizedResponse,
    403: problemResponse("The caller does not own the note"),
    404: problemResponse("Note not found"),
    500: unexpected,
  },
});

function domainProblem(error: Error, c: Context): Response {
  if (error instanceof Invalid) {
    return problem(c, {
      status: 400,
      detail: error.message,
      errors: [{ path: error.field, message: error.message }],
    });
  }
  if (error instanceof Forbidden) {
    return problem(c, { status: 403, detail: error.message });
  }
  if (error instanceof NotFound) {
    return problem(c, { status: 404, detail: error.message });
  }
  throw error;
}

export function notesRoute({ notes }: NotesRouteDeps): OpenAPIHono {
  const routes = new OpenAPIHono({ defaultHook: validationProblemHook });

  routes.onError(domainProblem);

  routes.openapi(createNoteRoute, async (c) => {
    const note = await notes.create({
      ownerId: c.req.valid("header")[callerHeader],
      ...c.req.valid("json"),
    });
    return c.json(toNoteResponse(note), 201);
  });

  routes.openapi(listNotesRoute, async (c) => {
    const owned = await notes.list(c.req.valid("header")[callerHeader]);
    return c.json({ notes: owned.map(toNoteResponse) }, 200);
  });

  routes.openapi(getNoteRoute, async (c) => {
    const note = await notes.get(c.req.valid("param").id);
    return c.json(toNoteResponse(note), 200);
  });

  routes.openapi(removeNoteRoute, async (c) => {
    await notes.remove({
      id: c.req.valid("param").id,
      actorId: c.req.valid("header")[callerHeader],
    });
    return c.body(null, 204);
  });

  return routes;
}
