import type { Note } from "./entity.js";

export interface NotesRepo {
  insert(note: Note): Promise<void>;
  /** Returns the owner's notes, newest first (createdAt desc, then id desc). */
  listByOwner(ownerId: string): Promise<Note[]>;
  getById(id: string): Promise<Note | undefined>;
  /** Deletes the note if it exists; deleting a missing id is a no-op. */
  delete(id: string): Promise<void>;
}
