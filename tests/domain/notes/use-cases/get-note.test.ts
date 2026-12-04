import { describe, expect, it } from "vitest";
import { NotFound } from "../../../../src/domain/notes/note-entity.js";
import { getNote } from "../../../../src/domain/notes/use-cases/get-note.js";
import { aNote, FakeNotesRepo } from "../fake-repo.js";

describe("getNote", () => {
  it("returns an existing note", async () => {
    const note = aNote();
    const repo = new FakeNotesRepo(note);

    await expect(getNote({ repo }, note.id)).resolves.toEqual(note);
  });

  it("throws NotFound for a missing note", async () => {
    const repo = new FakeNotesRepo();

    await expect(getNote({ repo }, "missing")).rejects.toBeInstanceOf(NotFound);
  });
});
