import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import {
  MarkdownSourceBlock,
  replaceMarkdownLineRange,
  splitMarkdownSourceBlocks,
  toggleMarkdownTaskLine,
} from "./note-markdown";
import { NoteMarkdownPreviewComponent } from "./note-markdown-preview.component";

@Component({
  selector: "app-note-markdown-live",
  standalone: true,
  imports: [NoteMarkdownPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        height: 100%;
      }

      .live-scroll {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 1.25rem 1.5rem 3rem;
        cursor: text;
      }

      .live-block {
        position: relative;
        border-radius: 0.5rem;
        padding: 0.15rem 0.5rem;
        margin: 0.15rem -0.5rem;
        border-left: 2px solid transparent;
        transition:
          background-color 120ms ease,
          border-color 120ms ease;
      }

      .live-block:hover {
        background: color-mix(in oklch, var(--color-base-200) 65%, transparent);
        border-left-color: color-mix(
          in oklch,
          var(--color-primary) 45%,
          transparent
        );
      }

      .live-block--editing {
        background: color-mix(in oklch, var(--color-base-200) 80%, transparent);
        border-left-color: var(--color-primary);
        padding: 0.35rem 0.5rem;
      }

      .live-block-textarea {
        width: 100%;
        display: block;
        resize: none;
        overflow: hidden;
        background: transparent;
        border: 0;
        padding: 0;
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
          "Liberation Mono", monospace;
        font-size: 14px;
        line-height: 1.65;
        color: var(--color-base-content);
      }

      .live-block-textarea:focus {
        outline: none;
      }

      .live-block-textarea::placeholder {
        color: color-mix(in oklch, var(--color-base-content) 35%, transparent);
      }

      .live-trailing-space {
        min-height: 6rem;
        flex: 1 1 auto;
      }
    `,
  ],
  template: `
    <div class="live-scroll flex flex-col" (click)="onContainerClick($event)">
      @if ((displayBlocks().length === 0 || editingEmpty()) && !isAppending()) {
        <textarea
          #blockTextareaEl
          class="live-block-textarea flex-1 min-h-40"
          spellcheck="false"
          autocomplete="off"
          [placeholder]="placeholder()"
          (compositionstart)="onCompositionStart()"
          (compositionend)="onEmptyCompositionEnd($event)"
          (input)="onEmptyInput($event)"
          (keydown)="onEmptyKeydown($event)"
          (blur)="commitAndExit()"
        ></textarea>
      } @else {
        @for (block of displayBlocks(); track $index) {
          @if (editingIndex() === $index) {
            <div
              class="live-block live-block--editing"
              (click)="$event.stopPropagation()"
            >
              <textarea
                #blockTextareaEl
                class="live-block-textarea"
                rows="1"
                spellcheck="false"
                autocomplete="off"
                [placeholder]="placeholder()"
                (compositionstart)="onCompositionStart()"
                (compositionend)="onBlockCompositionEnd($event)"
                (input)="onBlockInput($event)"
                (keydown)="onBlockKeydown($event, $index)"
                (blur)="commitAndExit()"
              ></textarea>
            </div>
          } @else {
            <div
              class="live-block"
              role="button"
              tabindex="0"
              (click)="onBlockClick($index, $event)"
              (keydown.enter)="startEditBlock($index, 'end')"
            >
              <app-note-markdown-preview
                [content]="block.raw"
                (taskToggle)="onBlockTaskToggle(block, $event)"
              />
            </div>
          }
        }

        @if (isAppending()) {
          <div
            class="live-block live-block--editing"
            (click)="$event.stopPropagation()"
          >
            <textarea
              #blockTextareaEl
              class="live-block-textarea"
              rows="1"
              spellcheck="false"
              autocomplete="off"
              [placeholder]="placeholder()"
              (compositionstart)="onCompositionStart()"
              (compositionend)="onAppendCompositionEnd($event)"
              (input)="onAppendInput($event)"
              (keydown)="onAppendKeydown($event)"
              (blur)="commitAndExit()"
            ></textarea>
          </div>
        } @else {
          <div
            class="live-trailing-space"
            (click)="startAppendBlock($event)"
          ></div>
        }
      }
    </div>
  `,
})
export class NoteMarkdownLiveComponent {
  content = input<string>("");
  placeholder = input<string>("");
  contentChange = output<string>();

  private textareaRef =
    viewChild<ElementRef<HTMLTextAreaElement>>("blockTextareaEl");

  readonly editingIndex = signal<number | null>(null);
  readonly isAppending = signal(false);
  readonly editingEmpty = signal(false);

  // Frozen snapshot while editing a block so block boundaries never shift
  // underneath the active textarea or break IME composition.
  private frozenBlocks = signal<MarkdownSourceBlock[] | null>(null);
  private editingBaseContent = "";
  private activeSpan: { startLine: number; endLine: number } | null = null;
  private editingDraft = "";
  private pendingCursor: "start" | "end" = "end";
  private isComposing = false;
  private isSwitchingBlock = false;
  private lastNoteContent = "";

  readonly displayBlocks = computed<MarkdownSourceBlock[]>(() => {
    const frozen = this.frozenBlocks();
    if (frozen !== null) {
      return frozen;
    }
    return splitMarkdownSourceBlocks(this.content());
  });

  constructor() {
    // Sync empty-state textarea value only when not composing
    effect(() => {
      const value = this.content();
      const blocks = this.displayBlocks();
      const textarea = this.textareaRef()?.nativeElement;

      if (
        (blocks.length === 0 || this.editingEmpty()) &&
        !this.isAppending() &&
        textarea &&
        !this.isComposing &&
        !this.editingEmpty() &&
        textarea.value !== value
      ) {
        textarea.value = value;
        this.resizeTextarea(textarea);
      }

      // If parent replaced the document (e.g. switched notes) while editing,
      // exit edit mode cleanly so stale spans are never written to the new note.
      if (
        (this.editingIndex() !== null || this.editingEmpty()) &&
        value !== this.lastNoteContent &&
        value !== this.editingBaseContent
      ) {
        this.resetEditingState();
      }
      this.lastNoteContent = value;
    });

    // When entering edit mode for a block, populate, size, and focus its textarea
    effect(() => {
      const idx = this.editingIndex();
      const appending = this.isAppending();
      const textarea = this.textareaRef()?.nativeElement;
      if (!textarea || (idx === null && !appending)) {
        return;
      }
      if (!this.isComposing && textarea.value !== this.editingDraft) {
        textarea.value = this.editingDraft;
      }
      this.resizeTextarea(textarea);
      queueMicrotask(() => {
        if (this.textareaRef()?.nativeElement !== textarea) return;
        textarea.focus();
        const pos = this.pendingCursor === "start" ? 0 : textarea.value.length;
        try {
          textarea.setSelectionRange(pos, pos);
        } catch {
          // Ignore selection errors in non-standard test environments
        }
      });
    });
  }

  onContainerClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.startAppendBlock(event);
    }
  }

  onBlockClick(index: number, event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest("a") || target?.closest('input[type="checkbox"]')) {
      return;
    }
    this.startEditBlock(index, "end");
  }

  startEditBlock(index: number, cursor: "start" | "end" = "end"): void {
    const blocks = this.displayBlocks();
    const block = blocks[index];
    if (!block) return;

    this.isSwitchingBlock = true;
    const latestContent = this.commitCurrentDraftIfDirty();
    const refreshedBlocks = splitMarkdownSourceBlocks(latestContent);
    const targetBlock = refreshedBlocks[index];
    if (!targetBlock) {
      this.isSwitchingBlock = false;
      this.resetEditingState();
      return;
    }

    this.isComposing = false;
    this.editingBaseContent = latestContent;
    this.activeSpan = {
      startLine: targetBlock.startLine,
      endLine: targetBlock.endLine,
    };
    this.editingDraft = targetBlock.raw;
    this.pendingCursor = cursor;
    this.frozenBlocks.set(refreshedBlocks);
    this.isAppending.set(false);
    this.editingIndex.set(index);
    this.isSwitchingBlock = false;
  }

  startAppendBlock(event?: Event): void {
    event?.stopPropagation();
    const latestContent = this.commitCurrentDraftIfDirty();
    const refreshedBlocks = splitMarkdownSourceBlocks(latestContent);

    if (refreshedBlocks.length === 0) {
      this.resetEditingState();
      queueMicrotask(() => this.textareaRef()?.nativeElement.focus());
      return;
    }

    this.isSwitchingBlock = true;
    this.isComposing = false;
    this.editingBaseContent = latestContent;
    this.activeSpan = null;
    this.editingDraft = "";
    this.pendingCursor = "end";
    this.frozenBlocks.set(refreshedBlocks);
    this.editingIndex.set(null);
    this.isAppending.set(true);
    this.isSwitchingBlock = false;
  }

  onCompositionStart(): void {
    this.isComposing = true;
  }

  onEmptyCompositionEnd(event: Event): void {
    this.isComposing = false;
    const value = (event.target as HTMLTextAreaElement).value;
    if (value) {
      this.editingEmpty.set(true);
    }
    this.emitDocumentChange(value);
  }

  onEmptyInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.resizeTextarea(textarea);
    if (this.isComposing || (event as InputEvent).isComposing) {
      return;
    }
    if (textarea.value) {
      this.editingEmpty.set(true);
    }
    this.emitDocumentChange(textarea.value);
  }

  onEmptyKeydown(event: KeyboardEvent): void {
    if (this.isComposing || event.isComposing) {
      return;
    }
    if (
      event.key === "Escape" ||
      (event.key === "Enter" && (event.metaKey || event.ctrlKey))
    ) {
      event.preventDefault();
      this.commitAndExit();
    }
  }

  onBlockCompositionEnd(event: Event): void {
    this.isComposing = false;
    const textarea = event.target as HTMLTextAreaElement;
    this.applyBlockDraft(textarea.value, textarea);
  }

  onBlockInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.resizeTextarea(textarea);
    if (this.isComposing || (event as InputEvent).isComposing) {
      return;
    }
    this.applyBlockDraft(textarea.value, textarea);
  }

  onAppendCompositionEnd(event: Event): void {
    this.isComposing = false;
    const textarea = event.target as HTMLTextAreaElement;
    this.applyAppendDraft(textarea.value, textarea);
  }

  onAppendInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    this.resizeTextarea(textarea);
    if (this.isComposing || (event as InputEvent).isComposing) {
      return;
    }
    this.applyAppendDraft(textarea.value, textarea);
  }

  onBlockKeydown(event: KeyboardEvent, index: number): void {
    if (this.isComposing || event.isComposing) {
      return;
    }
    const textarea = event.target as HTMLTextAreaElement;

    if (
      event.key === "Escape" ||
      (event.key === "Enter" && (event.metaKey || event.ctrlKey))
    ) {
      event.preventDefault();
      this.commitAndExit();
      return;
    }

    if (event.key === "ArrowUp" && this.isCaretOnFirstLine(textarea)) {
      if (index > 0) {
        event.preventDefault();
        this.startEditBlock(index - 1, "end");
      }
      return;
    }

    if (event.key === "ArrowDown" && this.isCaretOnLastLine(textarea)) {
      const total = this.displayBlocks().length;
      if (index < total - 1) {
        event.preventDefault();
        this.startEditBlock(index + 1, "start");
      }
    }
  }

  onAppendKeydown(event: KeyboardEvent): void {
    if (this.isComposing || event.isComposing) {
      return;
    }
    const textarea = event.target as HTMLTextAreaElement;

    if (
      event.key === "Escape" ||
      (event.key === "Enter" && (event.metaKey || event.ctrlKey))
    ) {
      event.preventDefault();
      this.commitAndExit();
      return;
    }

    if (event.key === "ArrowUp" && this.isCaretOnFirstLine(textarea)) {
      const total = this.displayBlocks().length;
      if (total > 0) {
        event.preventDefault();
        this.startEditBlock(total - 1, "end");
      }
    }
  }

  onBlockTaskToggle(block: MarkdownSourceBlock, localLineIndex: number): void {
    const latestContent = this.commitCurrentDraftIfDirty();
    const globalLineIndex = block.startLine + localLineIndex;
    const nextContent = toggleMarkdownTaskLine(latestContent, globalLineIndex);
    if (nextContent !== latestContent) {
      this.emitDocumentChange(nextContent);
      if (this.editingIndex() !== null || this.isAppending()) {
        this.frozenBlocks.set(splitMarkdownSourceBlocks(nextContent));
        this.editingBaseContent = nextContent;
      }
    }
  }

  commitAndExit(): void {
    if (this.isSwitchingBlock) {
      return;
    }
    this.commitCurrentDraftIfDirty();
    this.resetEditingState();
  }

  private applyBlockDraft(draft: string, textarea: HTMLTextAreaElement): void {
    this.editingDraft = draft;
    this.resizeTextarea(textarea);
    if (!this.activeSpan) return;
    const nextContent = replaceMarkdownLineRange(
      this.editingBaseContent,
      this.activeSpan.startLine,
      this.activeSpan.endLine,
      draft,
    );
    this.emitDocumentChange(nextContent);
  }

  private applyAppendDraft(draft: string, textarea: HTMLTextAreaElement): void {
    this.editingDraft = draft;
    this.resizeTextarea(textarea);
    if (!draft) {
      this.emitDocumentChange(this.editingBaseContent);
      return;
    }
    const sep = this.editingBaseContent.endsWith("\n\n")
      ? ""
      : this.editingBaseContent.endsWith("\n")
        ? "\n"
        : "\n\n";
    this.emitDocumentChange(`${this.editingBaseContent}${sep}${draft}`);
  }

  private commitCurrentDraftIfDirty(): string {
    if (this.editingIndex() !== null && this.activeSpan) {
      const next = replaceMarkdownLineRange(
        this.editingBaseContent,
        this.activeSpan.startLine,
        this.activeSpan.endLine,
        this.editingDraft,
      );
      if (next !== this.content()) {
        this.emitDocumentChange(next);
      }
      return next;
    }
    if (this.isAppending()) {
      if (!this.editingDraft) {
        return this.editingBaseContent;
      }
      const sep = this.editingBaseContent.endsWith("\n\n")
        ? ""
        : this.editingBaseContent.endsWith("\n")
          ? "\n"
          : "\n\n";
      const next = `${this.editingBaseContent}${sep}${this.editingDraft}`;
      if (next !== this.content()) {
        this.emitDocumentChange(next);
      }
      return next;
    }
    return this.content();
  }

  private emitDocumentChange(nextContent: string): void {
    this.lastNoteContent = nextContent;
    if (nextContent !== this.content()) {
      this.contentChange.emit(nextContent);
    }
  }

  private resetEditingState(): void {
    this.isComposing = false;
    this.editingIndex.set(null);
    this.isAppending.set(false);
    this.editingEmpty.set(false);
    this.frozenBlocks.set(null);
    this.activeSpan = null;
    this.editingDraft = "";
    this.editingBaseContent = "";
  }

  private resizeTextarea(textarea: HTMLTextAreaElement): void {
    textarea.style.height = "auto";
    if (textarea.scrollHeight > 0) {
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }

  private isCaretOnFirstLine(textarea: HTMLTextAreaElement): boolean {
    return (
      textarea.value.slice(0, textarea.selectionStart).indexOf("\n") === -1
    );
  }

  private isCaretOnLastLine(textarea: HTMLTextAreaElement): boolean {
    return textarea.value.slice(textarea.selectionEnd).indexOf("\n") === -1;
  }
}
