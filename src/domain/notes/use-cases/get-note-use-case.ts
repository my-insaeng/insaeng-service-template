import { NotFound, type Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface GetNoteDeps {
  repo: NotesRepo;
}

export async function getNoteUseCase(
  { repo }: GetNoteDeps,
  id: string,
): Promise<Note> {
  const note = await repo.getById(id);
  if (note === undefined) {
    throw new NotFound(id);
  }
  return note;
}
