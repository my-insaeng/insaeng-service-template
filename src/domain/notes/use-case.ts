import { Forbidden, normalizeTitle, NotFound, type Note } from "./entity.js";
import type { NotesRepo } from "./repo.js";

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface NotesUseCasesDeps {
  repo: NotesRepo;
  clock: Clock;
  ids: IdGenerator;
}

export interface CreateNoteInput {
  ownerId: string;
  title: string;
  body: string;
}

export interface RemoveNoteInput {
  id: string;
  actorId: string;
}

export interface NotesUseCases {
  create(input: CreateNoteInput): Promise<Note>;
  list(ownerId: string): Promise<Note[]>;
  get(id: string): Promise<Note>;
  remove(input: RemoveNoteInput): Promise<void>;
}

export function createNotesUseCases({
  repo,
  clock,
  ids,
}: NotesUseCasesDeps): NotesUseCases {
  async function get(id: string): Promise<Note> {
    const note = await repo.getById(id);
    if (note === undefined) {
      throw new NotFound(id);
    }
    return note;
  }

  return {
    async create({ ownerId, title, body }) {
      const note: Note = {
        id: ids.next(),
        ownerId,
        title: normalizeTitle(title),
        body,
        createdAt: clock.now(),
      };
      await repo.insert(note);
      return note;
    },

    list(ownerId) {
      return repo.listByOwner(ownerId);
    },

    get,

    async remove({ id, actorId }) {
      const note = await get(id);
      if (note.ownerId !== actorId) {
        throw new Forbidden(id, actorId);
      }
      await repo.delete(id);
    },
  };
}
