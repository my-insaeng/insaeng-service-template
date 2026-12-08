import type { AssertCanUseCase, Principal } from "@insaeng/auth/domain";
import {
  entityUid,
  noteResource,
  type Action,
  type NoteResource,
} from "../../authz/authz-entity.js";
import { NotFound, type Note } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";

export interface GetNoteInput {
  id: string;
  caller: Principal;
}

export interface GetNoteUseCase {
  execute(input: GetNoteInput): Promise<Note>;
}

export class GetNoteUseCaseImpl implements GetNoteUseCase {
  constructor(
    private readonly repo: NotesRepo,
    private readonly assertCan: AssertCanUseCase<Action, NoteResource>,
  ) {}

  async execute({ id, caller }: GetNoteInput): Promise<Note> {
    const note = await this.repo.getById(id);
    if (note === undefined) {
      throw new NotFound(id);
    }
    await this.assertCan.execute({
      principal: caller,
      action: "notes:read",
      resource: noteResource(
        { owner: entityUid("User", note.ownerId) },
        note.id,
      ),
    });
    return note;
  }
}
