import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Title } from "@angular/platform-browser";
import { provideRouter } from "@angular/router";
import { BehaviorSubject } from "rxjs";
import { vi } from "vitest";
import {
  NoteComponent,
  NOTES_STORAGE_KEY,
  NotesStorageState,
} from "./note.component";
import { I18nService } from "@app/services/i18n.service";
import { SettingsService } from "@app/services/settings.service";

describe("NoteComponent", () => {
  let fixture: ComponentFixture<NoteComponent>;
  let component: NoteComponent;
  let titleService: Title;
  let i18nService: I18nService;
  let chromeStore: Record<string, unknown>;
  let storageChangeListeners: Array<
    (changes: Record<string, { newValue?: unknown }>, areaName: string) => void
  >;

  beforeEach(async () => {
    document.title = "New Tab";
    chromeStore = {};
    storageChangeListeners = [];

    const chromeAny = (globalThis as unknown as { chrome: any }).chrome;
    chromeAny.storage.local.get.mockImplementation((key: string) =>
      Promise.resolve(key in chromeStore ? { [key]: chromeStore[key] } : {}),
    );
    chromeAny.storage.local.set.mockImplementation(
      (items: Record<string, unknown>) => {
        Object.assign(chromeStore, items);
        return Promise.resolve();
      },
    );
    chromeAny.storage.onChanged = {
      addListener: vi.fn((cb) => {
        storageChangeListeners.push(cb);
      }),
      removeListener: vi.fn((cb) => {
        storageChangeListeners = storageChangeListeners.filter((l) => l !== cb);
      }),
    };

    await TestBed.configureTestingModule({
      imports: [NoteComponent],
      providers: [
        provideRouter([]),
        {
          provide: SettingsService,
          useValue: {
            settingsSource: new BehaviorSubject({ theme: "light" }),
          },
        },
      ],
    }).compileComponents();

    titleService = TestBed.inject(Title);
    i18nService = TestBed.inject(I18nService);

    fixture = TestBed.createComponent(NoteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("should set page title to note title and restore previous title on destroy", () => {
    expect(titleService.getTitle()).toBe(i18nService.t("toolNote"));

    const editorTitleInput = fixture.nativeElement.querySelector(
      "section input",
    ) as HTMLInputElement;
    editorTitleInput.value = "Project Plan";
    editorTitleInput.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(titleService.getTitle()).toBe(
      `Project Plan - ${i18nService.t("toolNote")}`,
    );

    i18nService.setLanguage("zh_CN");
    fixture.detectChanges();
    expect(titleService.getTitle()).toBe(
      `Project Plan - ${i18nService.t("toolNote")}`,
    );

    fixture.destroy();
    expect(titleService.getTitle()).toBe("New Tab");
  });

  it("should initialize with one empty note and persist it to chrome.storage.local", () => {
    expect(component.notes().length).toBe(1);
    expect(component.activeNote()).toBeTruthy();

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.notes.length).toBe(1);
    expect(stored.activeNoteId).toBe(component.activeNoteId());
  });

  it("should debounce title and plain-text content changes and flush on destroy", () => {
    vi.useFakeTimers();
    const chromeAny = (globalThis as unknown as { chrome: any }).chrome;
    chromeAny.storage.local.set.mockClear();

    const titleInput = fixture.nativeElement.querySelector(
      'input[type="text"]:not([placeholder*="Search"])',
    ) as HTMLInputElement;
    const textarea = fixture.nativeElement.querySelector(
      "textarea",
    ) as HTMLTextAreaElement;

    // Locate the note title input inside the editor section
    const editorTitleInput = fixture.nativeElement.querySelector(
      "section input",
    ) as HTMLInputElement;
    expect(editorTitleInput).toBeTruthy();
    expect(titleInput).toBeTruthy();

    editorTitleInput.value = "Shopping List";
    editorTitleInput.dispatchEvent(new Event("input"));

    textarea.value = "Milk\nBread\nEggs";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    // Debounced: should not write synchronously on every keystroke
    expect(chromeAny.storage.local.set).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    expect(chromeAny.storage.local.set).toHaveBeenCalledTimes(1);

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.notes[0].title).toBe("Shopping List");
    expect(stored.notes[0].content).toBe("Milk\nBread\nEggs");

    // Verify pending edit flushes immediately on destroy
    textarea.value = "Milk\nBread\nEggs\nButter";
    textarea.dispatchEvent(new Event("input"));
    expect(chromeAny.storage.local.set).toHaveBeenCalledTimes(1);

    fixture.destroy();
    expect(chromeAny.storage.local.set).toHaveBeenCalledTimes(2);
    const flushed = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(flushed.notes[0].content).toBe("Milk\nBread\nEggs\nButter");
    vi.useRealTimers();
  });

  it("should create, switch, filter, and delete notes with confirmation for non-empty notes", async () => {
    const initialId = component.activeNoteId();
    component.createNote();
    fixture.detectChanges();

    expect(component.notes().length).toBe(2);
    const secondId = component.activeNoteId();
    expect(secondId).not.toBe(initialId);

    const editorTitleInput = fixture.nativeElement.querySelector(
      "section input",
    ) as HTMLInputElement;
    editorTitleInput.value = "Meeting Notes";
    editorTitleInput.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    component.searchQuery.set("Meeting");
    expect(component.filteredNotes().length).toBe(1);
    expect(component.filteredNotes()[0].id).toBe(secondId);

    component.clearSearch();
    component.selectNote(initialId!);
    expect(component.activeNoteId()).toBe(initialId);

    // Non-empty note requires confirmation modal
    await component.deleteNote(secondId!);
    fixture.detectChanges();
    const confirmModal = fixture.nativeElement.querySelector(
      "app-confirm-modal",
    ) as HTMLElement | null;
    expect(confirmModal).toBeTruthy();
    expect(component.notes().length).toBe(2);

    // Confirm deletion
    const confirmBtn = confirmModal!.querySelector(
      "button.btn-error",
    ) as HTMLButtonElement;
    confirmBtn.click();
    fixture.detectChanges();

    expect(component.notes().length).toBe(1);
    expect(component.activeNoteId()).toBe(initialId);

    // Empty note deletes immediately without confirmation, creating a fresh empty note
    await component.deleteNote(initialId!);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector("app-confirm-modal")).toBeNull();
    expect(component.notes().length).toBe(1);
    expect(component.activeNoteId()).not.toBe(initialId);
  });

  it("should sync notes when chrome.storage.onChanged fires from another tab", () => {
    const externalState: NotesStorageState = {
      notes: [
        {
          id: "ext-1",
          title: "Synced Note",
          content: "From another tab",
          createdAt: 1000,
          updatedAt: 2000,
        },
      ],
      activeNoteId: "ext-1",
    };
    chromeStore[NOTES_STORAGE_KEY] = externalState;

    for (const listener of storageChangeListeners) {
      listener({ [NOTES_STORAGE_KEY]: { newValue: externalState } }, "local");
    }
    fixture.detectChanges();

    expect(component.notes().length).toBe(1);
    expect(component.activeNote()?.title).toBe("Synced Note");
    expect(component.activeNote()?.content).toBe("From another tab");
  });

  it("should apply language from settingsSource", () => {
    const settingsService = TestBed.inject(SettingsService) as unknown as {
      settingsSource: BehaviorSubject<{ theme: string; language?: string }>;
    };
    settingsService.settingsSource.next({ theme: "dark", language: "zh_CN" });
    fixture.detectChanges();

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(i18nService.t("toolNote")).toBe("笔记");
  });

  it("should pin and unpin notes keeping pinned notes at the top and persisting state", () => {
    component.notes.set([
      {
        id: "n-old",
        title: "Old Note",
        content: "",
        createdAt: 100,
        updatedAt: 100,
      },
      {
        id: "n-new",
        title: "New Note",
        content: "",
        createdAt: 200,
        updatedAt: 300,
      },
    ]);
    component.activeNoteId.set("n-old");
    fixture.detectChanges();

    // Default updatedDesc puts n-new first
    expect(component.filteredNotes().map((n) => n.id)).toEqual([
      "n-new",
      "n-old",
    ]);

    // Pin n-old -> moves to top without changing updatedAt
    component.togglePin("n-old");
    fixture.detectChanges();

    expect(component.filteredNotes().map((n) => n.id)).toEqual([
      "n-old",
      "n-new",
    ]);
    const pinnedNote = component.notes().find((n) => n.id === "n-old");
    expect(pinnedNote?.pinned).toBe(true);
    expect(pinnedNote?.updatedAt).toBe(100);

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.notes.find((n) => n.id === "n-old")?.pinned).toBe(true);

    // Unpin n-old -> returns to its natural sorted position
    component.togglePin("n-old");
    fixture.detectChanges();
    expect(component.filteredNotes().map((n) => n.id)).toEqual([
      "n-new",
      "n-old",
    ]);
  });

  it("should sort notes by updated, created, and title while keeping pinned notes first", () => {
    component.notes.set([
      {
        id: "a",
        title: "Beta",
        content: "",
        createdAt: 300,
        updatedAt: 100,
      },
      {
        id: "b",
        title: "Alpha",
        content: "",
        createdAt: 100,
        updatedAt: 300,
      },
      {
        id: "c",
        title: "Gamma",
        content: "",
        createdAt: 200,
        updatedAt: 200,
        pinned: true,
      },
    ]);
    fixture.detectChanges();

    // updatedDesc (pinned c first, then b=300, a=100)
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "b", "a"]);

    component.setSortBy("updatedAsc");
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "a", "b"]);

    component.setSortBy("createdDesc");
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "a", "b"]);

    component.setSortBy("createdAsc");
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "b", "a"]);

    component.setSortBy("titleAsc");
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "b", "a"]);

    component.setSortBy("titleDesc");
    expect(component.filteredNotes().map((n) => n.id)).toEqual(["c", "a", "b"]);

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.sortBy).toBe("titleDesc");
  });

  it("should open sort menu, select an option, and close on Escape", () => {
    const sortBtn = fixture.nativeElement.querySelector(
      `button[aria-label="${i18nService.t("noteSort")}"]`,
    ) as HTMLButtonElement;
    expect(sortBtn).toBeTruthy();

    sortBtn.click();
    fixture.detectChanges();
    expect(component.sortMenuOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('[role="menu"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    fixture.detectChanges();
    expect(component.sortMenuOpen()).toBe(false);

    sortBtn.click();
    fixture.detectChanges();
    const titleAscBtn = fixture.nativeElement.querySelectorAll(
      '[role="menuitemradio"]',
    )[4] as HTMLButtonElement;
    titleAscBtn.click();
    fixture.detectChanges();

    expect(component.sortBy()).toBe("titleAsc");
    expect(component.sortMenuOpen()).toBe(false);
  });

  it("should create, rename, collapse/expand, and delete folders while moving notes safely", async () => {
    component.createFolder();
    fixture.detectChanges();

    expect(component.folders().length).toBe(1);
    const folderId = component.folders()[0].id;
    expect(component.editingFolderId()).toBe(folderId);

    // Rename folder
    component.editingFolderName.set("Projects");
    component.commitRenameFolder(folderId);
    fixture.detectChanges();
    expect(component.folders()[0].name).toBe("Projects");
    expect(component.editingFolderId()).toBeNull();

    // Create note in folder
    component.createNoteInFolder(folderId);
    fixture.detectChanges();
    const folderNoteId = component.activeNoteId()!;
    expect(component.notes().find((n) => n.id === folderNoteId)?.folderId).toBe(
      folderId,
    );
    expect(component.folderGroups()[0].notes.map((n) => n.id)).toContain(
      folderNoteId,
    );

    // Collapse & expand folder
    component.toggleFolderCollapse(folderId);
    fixture.detectChanges();
    expect(component.folders()[0].collapsed).toBe(true);
    expect(component.folderGroups()[0].collapsed).toBe(true);

    // Searching auto-expands matching collapsed folder
    component.notes.update((list) =>
      list.map((n) => (n.id === folderNoteId ? { ...n, title: "Roadmap" } : n)),
    );
    component.searchQuery.set("Roadmap");
    fixture.detectChanges();
    expect(component.folderGroups().length).toBe(1);
    expect(component.folderGroups()[0].collapsed).toBe(false);
    component.clearSearch();

    // Deleting non-empty folder requires confirmation and moves notes to root
    await component.deleteFolder(folderId);
    fixture.detectChanges();
    const confirmModal = fixture.nativeElement.querySelector(
      "app-confirm-modal",
    ) as HTMLElement | null;
    expect(confirmModal).toBeTruthy();
    (
      confirmModal!.querySelector("button.btn-error") as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(component.folders().length).toBe(0);
    expect(
      component.notes().find((n) => n.id === folderNoteId)?.folderId,
    ).toBeUndefined();
  });

  it("should move note between folders and root", () => {
    component.folders.set([
      {
        id: "f-1",
        name: "Personal",
        createdAt: 100,
        updatedAt: 100,
        collapsed: true,
      },
    ]);
    const noteId = component.activeNoteId()!;
    fixture.detectChanges();

    component.moveNoteToFolder(noteId, "f-1");
    fixture.detectChanges();

    expect(component.notes().find((n) => n.id === noteId)?.folderId).toBe(
      "f-1",
    );
    expect(component.folders()[0].collapsed).toBe(false);
    expect(component.rootNotes().some((n) => n.id === noteId)).toBe(false);

    component.moveNoteToFolder(noteId, null);
    fixture.detectChanges();
    expect(
      component.notes().find((n) => n.id === noteId)?.folderId,
    ).toBeUndefined();
    expect(component.rootNotes().some((n) => n.id === noteId)).toBe(true);
  });

  it("should switch group order between foldersFirst and notesFirst and persist it", () => {
    component.folders.set([
      {
        id: "f-1",
        name: "Work",
        createdAt: 100,
        updatedAt: 100,
      },
    ]);
    component.notes.set([
      {
        id: "n-root",
        title: "Root Note",
        content: "",
        createdAt: 100,
        updatedAt: 100,
      },
      {
        id: "n-folder",
        title: "Folder Note",
        content: "",
        createdAt: 200,
        updatedAt: 200,
        folderId: "f-1",
      },
    ]);
    component.activeNoteId.set("n-root");
    fixture.detectChanges();

    const getSidebarOrder = () => {
      const aside = fixture.nativeElement.querySelector("aside") as HTMLElement;
      const text = aside.textContent ?? "";
      return {
        folderIdx: text.indexOf("Work"),
        rootIdx: text.indexOf("Root Note"),
      };
    };

    // Default: notesFirst
    expect(component.groupOrder()).toBe("notesFirst");
    const notesFirstPos = getSidebarOrder();
    expect(notesFirstPos.rootIdx).toBeLessThan(notesFirstPos.folderIdx);

    // Switch via sort menu to foldersFirst
    const sortBtn = fixture.nativeElement.querySelector(
      `button[aria-label="${i18nService.t("noteSort")}"]`,
    ) as HTMLButtonElement;
    sortBtn.click();
    fixture.detectChanges();

    const menuItems = fixture.nativeElement.querySelectorAll(
      '[role="menuitemradio"]',
    );
    const foldersFirstBtn = menuItems[
      menuItems.length - 1
    ] as HTMLButtonElement;
    foldersFirstBtn.click();
    fixture.detectChanges();

    expect(component.groupOrder()).toBe("foldersFirst");
    const foldersFirstPos = getSidebarOrder();
    expect(foldersFirstPos.folderIdx).toBeLessThan(foldersFirstPos.rootIdx);

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.groupOrder).toBe("foldersFirst");
  });

  it("should not overwrite textarea value or commit state during IME composition", () => {
    const textarea = fixture.nativeElement.querySelector(
      "textarea",
    ) as HTMLTextAreaElement;

    // Seed initial sentence
    textarea.value = "今天天气真好";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(component.activeNote()?.content).toBe("今天天气真好");

    // Spy on the native value setter to verify Angular never rewrites textarea.value while typing
    const valueDescriptor = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!;
    const setValueSpy = vi.fn();
    Object.defineProperty(textarea, "value", {
      configurable: true,
      get() {
        return valueDescriptor.get!.call(this);
      },
      set(val: string) {
        setValueSpy(val);
        valueDescriptor.set!.call(this, val);
      },
    });

    // Simulate Chinese IME composition in the middle of the sentence
    textarea.dispatchEvent(new Event("compositionstart"));
    valueDescriptor.set!.call(textarea, "今天nihao天气真好");
    textarea.dispatchEvent(
      new InputEvent("input", { isComposing: true, data: "nihao" }),
    );
    fixture.detectChanges();

    // State must not be updated with intermediate pinyin and DOM value must not be rewritten
    expect(component.activeNote()?.content).toBe("今天天气真好");
    expect(setValueSpy).not.toHaveBeenCalled();

    // Commit Chinese candidate
    valueDescriptor.set!.call(textarea, "今天你好天气真好");
    textarea.dispatchEvent(new Event("compositionend"));
    fixture.detectChanges();

    expect(component.activeNote()?.content).toBe("今天你好天气真好");
    expect(setValueSpy).not.toHaveBeenCalled();
  });

  it("should ignore stale chrome.storage.onChanged echoes from its own saves", () => {
    vi.useFakeTimers();
    const textarea = fixture.nativeElement.querySelector(
      "textarea",
    ) as HTMLTextAreaElement;

    textarea.value = "你好";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    // Debounced save fires with "你好"
    vi.advanceTimersByTime(300);
    const savedSnapshot = structuredClone(
      chromeStore[NOTES_STORAGE_KEY],
    ) as NotesStorageState;
    expect(savedSnapshot.notes[0].content).toBe("你好");

    // User continues typing before chrome.storage.onChanged delivers the echo
    textarea.value = "你好世界";
    textarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(component.activeNote()?.content).toBe("你好世界");

    // Delayed echo of the earlier save arrives
    for (const listener of storageChangeListeners) {
      listener({ [NOTES_STORAGE_KEY]: { newValue: savedSnapshot } }, "local");
    }
    fixture.detectChanges();

    // Newer local edits must NOT be reverted by the stale echo
    expect(component.activeNote()?.content).toBe("你好世界");
    expect(textarea.value).toBe("你好世界");
    vi.useRealTimers();
  });

  it("should default to plain text and allow toggling to markdown live mode", () => {
    const noteId = component.activeNoteId()!;
    expect(component.activeFormat()).toBe("plain");
    expect(
      fixture.nativeElement.querySelector("app-note-markdown-live"),
    ).toBeNull();

    // Seed content in plain text mode first
    const plainTextarea = fixture.nativeElement.querySelector(
      "textarea",
    ) as HTMLTextAreaElement;
    plainTextarea.value = "# Heading\n\n- [ ] Task one";
    plainTextarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    // Switch to Markdown format -> renders live block-edit mode directly without view-mode switcher
    component.setNoteFormat(noteId, "markdown");
    fixture.detectChanges();

    expect(component.activeFormat()).toBe("markdown");
    const liveEl = fixture.nativeElement.querySelector(
      "app-note-markdown-live",
    ) as HTMLElement;
    expect(liveEl).toBeTruthy();
    expect(
      fixture.nativeElement.querySelectorAll('[role="radiogroup"]').length,
    ).toBe(1);

    const stored = chromeStore[NOTES_STORAGE_KEY] as NotesStorageState;
    expect(stored.notes[0].format).toBe("markdown");

    const liveBlocks = liveEl.querySelectorAll(".live-block");
    expect(liveBlocks.length).toBe(2);
    expect(liveEl.querySelector("h1")?.textContent?.trim()).toBe("Heading");

    // Toggle task checkbox inside live mode without entering edit mode
    const liveCheckbox = liveEl.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    liveCheckbox.click();
    liveCheckbox.dispatchEvent(new Event("change"));
    fixture.detectChanges();
    expect(component.activeNote()?.content).toBe("# Heading\n\n- [x] Task one");
    expect(liveEl.querySelector("textarea")).toBeNull();

    // Click heading block to edit it inline, then press Escape to re-render
    (liveEl.querySelectorAll(".live-block")[0] as HTMLElement).click();
    fixture.detectChanges();
    const blockTextarea = liveEl.querySelector(
      "textarea",
    ) as HTMLTextAreaElement;
    expect(blockTextarea).toBeTruthy();
    expect(blockTextarea.value).toBe("# Heading");

    blockTextarea.value = "# Updated Heading";
    blockTextarea.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(component.activeNote()?.content).toBe(
      "# Updated Heading\n\n- [x] Task one",
    );

    blockTextarea.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape" }),
    );
    fixture.detectChanges();
    expect(liveEl.querySelector("textarea")).toBeNull();
    expect(liveEl.querySelector("h1")?.textContent?.trim()).toBe(
      "Updated Heading",
    );

    // Switch back to plain text preserves content
    component.setNoteFormat(noteId, "plain");
    fixture.detectChanges();
    expect(component.activeFormat()).toBe("plain");
    expect(
      fixture.nativeElement.querySelector("app-note-markdown-live"),
    ).toBeNull();
    expect(component.activeNote()?.content).toBe(
      "# Updated Heading\n\n- [x] Task one",
    );
  });
});
