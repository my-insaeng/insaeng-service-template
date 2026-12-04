import { beforeEach, describe, expect, it } from "vitest";
import {
  Forbidden,
  Invalid,
  NotFound,
  TITLE_MAX_LENGTH,
} from "../../../src/domain/notes/entity.js";
import {
  createNotesUseCases,
  type NotesUseCases,
} from "../../../src/domain/notes/use-case.js";
import { FakeNotesRepo } from "./fake-repo.js";

const start = new Date("2026-01-01T00:00:00.000Z");

describe("notes use cases", () => {
  let repo: FakeNotesRepo;
  let notes: NotesUseCases;

  beforeEach(() => {
    repo = new FakeNotesRepo();
    let tick = 0;
    let seq = 0;
    notes = createNotesUseCases({
      repo,
      clock: { now: () => new Date(start.getTime() + 1000 * tick++) },
      ids: { next: () => `note-${String(++seq)}` },
    });
  });

  describe("create", () => {
    it("stores a note with the injected id and timestamp", async () => {
      const note = await notes.create({
        ownerId: "alice",
        title: "Groceries",
        body: "milk, eggs",
      });

      expect(note).toEqual({
        id: "note-1",
        ownerId: "alice",
        title: "Groceries",
        body: "milk, eggs",
        createdAt: start,
      });
      expect(repo.notes.get("note-1")).toEqual(note);
    });

    it("trims the title", async () => {
      const note = await notes.create({
        ownerId: "alice",
        title: "  Groceries \n",
        body: "",
      });

      expect(note.title).toBe("Groceries");
    });

    it("accepts a title of exactly the maximum length", async () => {
      const title = "a".repeat(TITLE_MAX_LENGTH);

      const note = await notes.create({ ownerId: "alice", title, body: "" });

      expect(note.title).toBe(title);
    });

    it("counts title length in code points, not UTF-16 units", async () => {
      const title = "😀".repeat(TITLE_MAX_LENGTH);

      const note = await notes.create({ ownerId: "alice", title, body: "" });

      expect(note.title).toBe(title);
    });

    it.each([
      ["an empty", ""],
      ["a whitespace-only", "   \t\n"],
      ["a too-long", "a".repeat(TITLE_MAX_LENGTH + 1)],
    ])("rejects %s title with Invalid", async (_label, title) => {
      await expect(
        notes.create({ ownerId: "alice", title, body: "" }),
      ).rejects.toBeInstanceOf(Invalid);
      expect(repo.notes.size).toBe(0);
    });
  });

  describe("list", () => {
    it("returns only the owner's notes, newest first", async () => {
      const first = await notes.create({
        ownerId: "alice",
        title: "one",
        body: "",
      });
      await notes.create({ ownerId: "bob", title: "theirs", body: "" });
      const second = await notes.create({
        ownerId: "alice",
        title: "two",
        body: "",
      });

      await expect(notes.list("alice")).resolves.toEqual([second, first]);
    });

    it("returns an empty list for an owner with no notes", async () => {
      await expect(notes.list("nobody")).resolves.toEqual([]);
    });
  });

  describe("get", () => {
    it("returns an existing note", async () => {
      const note = await notes.create({
        ownerId: "alice",
        title: "one",
        body: "",
      });

      await expect(notes.get(note.id)).resolves.toEqual(note);
    });

    it("throws NotFound for a missing note", async () => {
      await expect(notes.get("missing")).rejects.toBeInstanceOf(NotFound);
    });
  });

  describe("remove", () => {
    it("lets the owner delete their note", async () => {
      const note = await notes.create({
        ownerId: "alice",
        title: "one",
        body: "",
      });

      await notes.remove({ id: note.id, actorId: "alice" });

      expect(repo.notes.has(note.id)).toBe(false);
    });

    it("throws Forbidden for anyone but the owner and keeps the note", async () => {
      const note = await notes.create({
        ownerId: "alice",
        title: "one",
        body: "",
      });

      await expect(
        notes.remove({ id: note.id, actorId: "bob" }),
      ).rejects.toBeInstanceOf(Forbidden);
      expect(repo.notes.has(note.id)).toBe(true);
    });

    it("throws NotFound for a missing note", async () => {
      await expect(
        notes.remove({ id: "missing", actorId: "alice" }),
      ).rejects.toBeInstanceOf(NotFound);
    });
  });
});
