import type { Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface ListNotesDeps {
  repo: NotesRepo;
}

export function listNotesUseCase(
  { repo }: ListNotesDeps,
  ownerId: string,
): Promise<Note[]> {
  return repo.listByOwner(ownerId);
}
