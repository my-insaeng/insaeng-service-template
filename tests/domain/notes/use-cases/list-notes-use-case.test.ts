import { describe, expect, it } from "vitest";
import { ListNotesUseCaseImpl } from "../../../../src/domain/notes/use-cases/list-notes-use-case.js";
import { aNote, FakeNotesRepo } from "../../../support/notes/fake-repo.js";

describe("ListNotesUseCaseImpl", () => {
  it("returns only the owner's notes, newest first", async () => {
    const older = aNote({
      id: "note-1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const theirs = aNote({ id: "note-2", ownerId: "bob" });
    const newer = aNote({
      id: "note-3",
      createdAt: new Date("2026-01-02T00:00:00.000Z"),
    });
    const repo = new FakeNotesRepo(older, theirs, newer);

    await expect(
      new ListNotesUseCaseImpl(repo).execute("alice"),
    ).resolves.toEqual([newer, older]);
  });

  it("returns an empty list for an owner with no notes", async () => {
    const repo = new FakeNotesRepo(aNote());

    await expect(
      new ListNotesUseCaseImpl(repo).execute("nobody"),
    ).resolves.toEqual([]);
  });
});
