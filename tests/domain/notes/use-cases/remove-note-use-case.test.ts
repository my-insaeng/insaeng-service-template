import { describe, expect, it } from "vitest";
import {
  Forbidden,
  NotFound,
  type Note,
} from "../../../../src/domain/notes/note-entity.js";
import { GetNoteUseCaseImpl } from "../../../../src/domain/notes/use-cases/get-note-use-case.js";
import { RemoveNoteUseCaseImpl } from "../../../../src/domain/notes/use-cases/remove-note-use-case.js";
import { aNote, FakeNotesRepo } from "../../../support/notes/fake-repo.js";

function buildRemoveNote(...seed: Note[]) {
  const repo = new FakeNotesRepo(...seed);
  const removeNote = new RemoveNoteUseCaseImpl(
    repo,
    new GetNoteUseCaseImpl(repo),
  );
  return { repo, removeNote };
}

describe("RemoveNoteUseCaseImpl", () => {
  it("lets the owner delete their note", async () => {
    const note = aNote({ ownerId: "alice" });
    const { repo, removeNote } = buildRemoveNote(note);

    await removeNote.execute({ id: note.id, actorId: "alice" });

    expect(repo.notes.has(note.id)).toBe(false);
  });

  it("throws Forbidden for anyone but the owner and keeps the note", async () => {
    const note = aNote({ ownerId: "alice" });
    const { repo, removeNote } = buildRemoveNote(note);

    await expect(
      removeNote.execute({ id: note.id, actorId: "bob" }),
    ).rejects.toBeInstanceOf(Forbidden);
    expect(repo.notes.has(note.id)).toBe(true);
  });

  it("throws NotFound for a missing note", async () => {
    const { removeNote } = buildRemoveNote();

    await expect(
      removeNote.execute({ id: "missing", actorId: "alice" }),
    ).rejects.toBeInstanceOf(NotFound);
  });
});
