import { describe, expect, it } from "vitest";
import {
  Forbidden,
  NotFound,
} from "../../../../src/domain/notes/note-entity.js";
import { removeNoteUseCase } from "../../../../src/domain/notes/use-cases/remove-note-use-case.js";
import { aNote, FakeNotesRepo } from "../../../support/notes/fake-repo.js";

describe("removeNoteUseCase", () => {
  it("lets the owner delete their note", async () => {
    const note = aNote({ ownerId: "alice" });
    const repo = new FakeNotesRepo(note);

    await removeNoteUseCase({ repo }, { id: note.id, actorId: "alice" });

    expect(repo.notes.has(note.id)).toBe(false);
  });

  it("throws Forbidden for anyone but the owner and keeps the note", async () => {
    const note = aNote({ ownerId: "alice" });
    const repo = new FakeNotesRepo(note);

    await expect(
      removeNoteUseCase({ repo }, { id: note.id, actorId: "bob" }),
    ).rejects.toBeInstanceOf(Forbidden);
    expect(repo.notes.has(note.id)).toBe(true);
  });

  it("throws NotFound for a missing note", async () => {
    const repo = new FakeNotesRepo();

    await expect(
      removeNoteUseCase({ repo }, { id: "missing", actorId: "alice" }),
    ).rejects.toBeInstanceOf(NotFound);
  });
});
