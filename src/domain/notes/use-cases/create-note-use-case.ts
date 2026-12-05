import { normalizeTitle, type Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface CreateNoteDeps {
  repo: NotesRepo;
  clock: Clock;
  ids: IdGenerator;
}

export interface CreateNoteInput {
  ownerId: string;
  title: string;
  body: string;
}

export async function createNoteUseCase(
  { repo, clock, ids }: CreateNoteDeps,
  { ownerId, title, body }: CreateNoteInput,
): Promise<Note> {
  const note: Note = {
    id: ids.next(),
    ownerId,
    title: normalizeTitle(title),
    body,
    createdAt: clock.now(),
  };
  await repo.insert(note);
  return note;
}
