import type pg from "pg";
import { z } from "zod";
import type { Note } from "../../domain/notes/note-entity.js";
import type { NotesRepo } from "../../domain/notes/notes-repo.js";
import { queryDbSource } from "../sources/db/db-source.js";

const noteRow = z.object({
  id: z.string(),
  owner_id: z.string(),
  title: z.string(),
  body: z.string(),
  created_at: z.date(),
});

type NoteRow = z.infer<typeof noteRow>;

const noRows = z.never();

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
  };
}

export function createNotesRepo(pool: pg.Pool): NotesRepo {
  return {
    async insert(note) {
      await queryDbSource(
        pool,
        `INSERT INTO notes (id, owner_id, title, body, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [note.id, note.ownerId, note.title, note.body, note.createdAt],
        noRows,
      );
    },

    async listByOwner(ownerId) {
      const rows = await queryDbSource(
        pool,
        `SELECT id, owner_id, title, body, created_at
         FROM notes
         WHERE owner_id = $1
         ORDER BY created_at DESC, id DESC`,
        [ownerId],
        noteRow,
      );
      return rows.map(toNote);
    },

    async getById(id) {
      const [row] = await queryDbSource(
        pool,
        `SELECT id, owner_id, title, body, created_at
         FROM notes
         WHERE id = $1`,
        [id],
        noteRow,
      );
      return row === undefined ? undefined : toNote(row);
    },

    async delete(id) {
      await queryDbSource(
        pool,
        "DELETE FROM notes WHERE id = $1",
        [id],
        noRows,
      );
    },
  };
}
