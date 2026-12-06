import { Forbidden } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";
import type { GetNoteUseCase } from "./get-note-use-case.js";

export interface RemoveNoteInput {
  id: string;
  actorId: string;
}

export interface RemoveNoteUseCase {
  execute(input: RemoveNoteInput): Promise<void>;
}

export class RemoveNoteUseCaseImpl implements RemoveNoteUseCase {
  constructor(
    private readonly repo: NotesRepo,
    private readonly getNote: GetNoteUseCase,
  ) {}

  async execute({ id, actorId }: RemoveNoteInput): Promise<void> {
    const note = await this.getNote.execute(id);
    if (note.ownerId !== actorId) {
      throw new Forbidden(id, actorId);
    }
    await this.repo.delete(id);
  }
}
