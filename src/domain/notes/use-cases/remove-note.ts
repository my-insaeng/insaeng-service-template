import { Forbidden } from "../note-entity.js";
import type { NotesRepo } from "../notes-repo.js";
import { getNote } from "./get-note.js";

export interface RemoveNoteDeps {
  repo: NotesRepo;
}

export interface RemoveNoteInput {
  id: string;
  actorId: string;
}

export async function removeNote(
  { repo }: RemoveNoteDeps,
  { id, actorId }: RemoveNoteInput,
): Promise<void> {
  const note = await getNote({ repo }, id);
  if (note.ownerId !== actorId) {
    throw new Forbidden(id, actorId);
  }
  await repo.delete(id);
}
