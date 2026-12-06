import { describe, expect, it } from "vitest";
import { NotFound } from "../../../../src/domain/notes/note-entity.js";
import { GetNoteUseCaseImpl } from "../../../../src/domain/notes/use-cases/get-note-use-case.js";
import { aNote, FakeNotesRepo } from "../../../support/notes/fake-repo.js";

describe("GetNoteUseCaseImpl", () => {
  it("returns an existing note", async () => {
    const note = aNote();
    const getNote = new GetNoteUseCaseImpl(new FakeNotesRepo(note));

    await expect(getNote.execute(note.id)).resolves.toEqual(note);
  });

  it("throws NotFound for a missing note", async () => {
    const getNote = new GetNoteUseCaseImpl(new FakeNotesRepo());

    await expect(getNote.execute("missing")).rejects.toBeInstanceOf(NotFound);
  });
});
