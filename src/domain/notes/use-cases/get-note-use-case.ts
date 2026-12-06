import { NotFound, type Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface GetNoteUseCase {
  execute(id: string): Promise<Note>;
}

export class GetNoteUseCaseImpl implements GetNoteUseCase {
  constructor(private readonly repo: NotesRepo) {}

  async execute(id: string): Promise<Note> {
    const note = await this.repo.getById(id);
    if (note === undefined) {
      throw new NotFound(id);
    }
    return note;
  }
}
