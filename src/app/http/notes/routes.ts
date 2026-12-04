import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import {
  Forbidden,
  Invalid,
  NotFound,
  type Note,
} from "../../../domain/notes/note-entity.js";
import type { NotesRepo } from "../../../domain/notes/notes-repo.js";
import {
  createNote,
  type Clock,
  type IdGenerator,
} from "../../../domain/notes/use-cases/create-note.js";
import { getNote } from "../../../domain/notes/use-cases/get-note.js";
import { listNotes } from "../../../domain/notes/use-cases/list-notes.js";
import { removeNote } from "../../../domain/notes/use-cases/remove-note.js";
import { problem, problemResponse, validationProblemHook } from "../problem.js";

export interface NotesRoutesDeps {
  repo: NotesRepo;
  clock: Clock;
  ids: IdGenerator;
}

const callerHeader = "x-user-id";

const CallerHeadersSchema = z.object({
  [callerHeader]: z
    .string()
    .min(1)
    .openapi({
      param: { name: callerHeader, in: "header" },
      description: "Placeholder caller identity until authentication exists",
      example: "alice",
    }),
});

const NoteIdParamsSchema = z.object({
  id: z.string().openapi({
    param: { name: "id", in: "path" },
    example: "0b9e6f2c-5d1a-4f5e-9a51-3c7f2a8d4e10",
  }),
});

const NoteSchema = z
  .object({
    id: z.string(),
    ownerId: z.string(),
    title: z.string(),
    body: z.string(),
    createdAt: z.iso.datetime(),
  })
  .openapi("Note");

const NoteListSchema = z
  .object({ notes: z.array(NoteSchema) })
  .openapi("NoteList");

const CreateNoteBodySchema = z
  .object({
    title: z.string().openapi({ example: "Groceries" }),
    body: z.string().openapi({ example: "milk, eggs" }),
  })
  .openapi("CreateNote");

const requireCaller = createMiddleware(async (c, next) => {
  if ((c.req.header(callerHeader) ?? "").trim() === "") {
    return problem(c, {
      status: 401,
      detail: `The ${callerHeader} header is required`,
    });
  }
  await next();
  return undefined;
});

const unauthorized = problemResponse(`Missing ${callerHeader} header`);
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
    401: unauthorized,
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
    401: unauthorized,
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
    401: unauthorized,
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
    401: unauthorized,
    403: problemResponse("The caller does not own the note"),
    404: problemResponse("Note not found"),
    500: unexpected,
  },
});

function toNoteResponse(note: Note): z.infer<typeof NoteSchema> {
  return {
    id: note.id,
    ownerId: note.ownerId,
    title: note.title,
    body: note.body,
    createdAt: note.createdAt.toISOString(),
  };
}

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

export function notesRoutes({
  repo,
  clock,
  ids,
}: NotesRoutesDeps): OpenAPIHono {
  const routes = new OpenAPIHono({ defaultHook: validationProblemHook });

  routes.onError(domainProblem);

  routes.openapi(createNoteRoute, async (c) => {
    const note = await createNote(
      { repo, clock, ids },
      { ownerId: c.req.valid("header")[callerHeader], ...c.req.valid("json") },
    );
    return c.json(toNoteResponse(note), 201);
  });

  routes.openapi(listNotesRoute, async (c) => {
    const notes = await listNotes(
      { repo },
      c.req.valid("header")[callerHeader],
    );
    return c.json({ notes: notes.map(toNoteResponse) }, 200);
  });

  routes.openapi(getNoteRoute, async (c) => {
    const note = await getNote({ repo }, c.req.valid("param").id);
    return c.json(toNoteResponse(note), 200);
  });

  routes.openapi(removeNoteRoute, async (c) => {
    await removeNote(
      { repo },
      {
        id: c.req.valid("param").id,
        actorId: c.req.valid("header")[callerHeader],
      },
    );
    return c.body(null, 204);
  });

  return routes;
}
