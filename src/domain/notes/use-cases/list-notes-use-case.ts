import type { Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface ListNotesUseCase {
  execute(ownerId: string): Promise<Note[]>;
}

export class ListNotesUseCaseImpl implements ListNotesUseCase {
  constructor(private readonly repo: NotesRepo) {}

  execute(ownerId: string): Promise<Note[]> {
    return this.repo.listByOwner(ownerId);
  }
}
