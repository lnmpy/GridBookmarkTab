import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from "@angular/core";
import { CodeToken, highlightCode } from "./note-code-highlight";
import {
  MarkdownBlock,
  MarkdownInlineToken,
  parseMarkdown,
} from "./note-markdown";

@Component({
  selector: "app-note-markdown-preview",
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
      }

      .md-preview {
        font-family:
          ui-sans-serif,
          system-ui,
          -apple-system,
          BlinkMacSystemFont,
          "Segoe UI",
          Roboto,
          sans-serif;
        font-size: 15px;
        line-height: 1.7;
        word-break: break-word;
      }

      .md-preview h1 {
        font-size: 1.65em;
        font-weight: 700;
        line-height: 1.3;
        margin: 1.1em 0 0.5em;
        padding-bottom: 0.25em;
        border-bottom: 1px solid var(--gbk-line);
        color: var(--color-primary);
      }

      .md-preview h2 {
        font-size: 1.35em;
        font-weight: 700;
        line-height: 1.35;
        margin: 1.1em 0 0.45em;
        padding-bottom: 0.2em;
        border-bottom: 1px solid var(--gbk-line-soft);
        color: color-mix(
          in oklch,
          var(--color-primary) 82%,
          var(--color-base-content)
        );
      }

      .md-preview h3 {
        font-size: 1.15em;
        font-weight: 650;
        line-height: 1.4;
        margin: 1em 0 0.4em;
        color: color-mix(
          in oklch,
          var(--color-primary) 62%,
          var(--color-base-content)
        );
      }

      .md-preview h4,
      .md-preview h5,
      .md-preview h6 {
        font-size: 1em;
        font-weight: 600;
        line-height: 1.45;
        margin: 0.9em 0 0.35em;
      }

      .md-preview > :first-child {
        margin-top: 0;
      }

      .md-preview p {
        margin: 0.6em 0;
      }

      .md-preview ul,
      .md-preview ol {
        margin: 0.5em 0;
        padding-left: 1.5em;
      }

      .md-preview ul {
        list-style-type: disc;
      }

      .md-preview ol {
        list-style-type: decimal;
      }

      .md-preview ul.md-task-list {
        list-style-type: none;
        padding-left: 0.25em;
      }

      .md-preview li {
        margin: 0.2em 0;
      }

      .md-preview li.md-task-item {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
      }

      .md-preview blockquote {
        margin: 0.7em 0;
        padding: 0.3em 0 0.3em 0.9em;
        border-left: 3px solid
          color-mix(in oklch, var(--color-primary) 55%, transparent);
        color: var(--gbk-ink-2);
        background: color-mix(in oklch, var(--color-base-200) 65%, transparent);
        border-radius: 0 0.375rem 0.375rem 0;
      }

      .md-preview code.md-inline-code {
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
          "Liberation Mono", monospace;
        font-size: 0.875em;
        padding: 0.12em 0.38em;
        border-radius: 0.375rem;
        color: var(--gbk-highlight-fg);
        background: var(--gbk-highlight-bg);
        border: 1px solid
          color-mix(in oklch, var(--color-primary) 18%, transparent);
      }

      .md-preview pre.md-code-block {
        margin: 0.75em 0;
        padding: 0.85em 1em;
        border-radius: 0.625rem;
        background: var(--color-base-200);
        border: 1px solid var(--gbk-line);
        overflow-x: auto;
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
          "Liberation Mono", monospace;
        font-size: 13px;
        line-height: 1.55;
      }

      /* Code syntax highlighting (light theme) */
      .md-preview .hl-comment {
        color: #8a867f;
        font-style: italic;
      }
      .md-preview .hl-keyword {
        color: #4f46e5;
        font-weight: 500;
      }
      .md-preview .hl-string {
        color: #2f7d4a;
      }
      .md-preview .hl-number {
        color: #c2410c;
      }
      .md-preview .hl-literal {
        color: #9333ea;
      }
      .md-preview .hl-function {
        color: #1d4ed8;
      }
      .md-preview .hl-type {
        color: #b45309;
      }
      .md-preview .hl-tag {
        color: #c2410c;
      }
      .md-preview .hl-attr {
        color: #0f766e;
      }
      .md-preview .hl-punctuation {
        color: #6b6862;
      }

      /* Code syntax highlighting (dark theme) */
      :host-context([data-theme="dark"]) .md-preview .hl-comment {
        color: #77736c;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-keyword {
        color: #a5b4fc;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-string {
        color: #86efac;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-number {
        color: #fdba74;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-literal {
        color: #d8b4fe;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-function {
        color: #93c5fd;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-type {
        color: #fcd34d;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-tag {
        color: #fca5a5;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-attr {
        color: #5eead4;
      }
      :host-context([data-theme="dark"]) .md-preview .hl-punctuation {
        color: #a19d95;
      }

      .md-preview hr {
        border: 0;
        border-top: 1px solid var(--gbk-line);
        margin: 1.25em 0;
      }

      .md-preview a {
        color: var(--color-primary);
        text-decoration: underline;
        text-underline-offset: 2px;
      }

      .md-preview a:hover {
        opacity: 0.85;
      }

      .md-preview table {
        width: 100%;
        border-collapse: collapse;
        margin: 0.75em 0;
        font-size: 0.925em;
      }

      .md-preview th,
      .md-preview td {
        border: 1px solid var(--gbk-line);
        padding: 0.4em 0.75em;
      }

      .md-preview th {
        background: var(--color-base-200);
        font-weight: 600;
      }

      .md-preview img {
        max-width: 100%;
        border-radius: 0.5rem;
        margin: 0.5em 0;
      }
    `,
  ],
  template: `
    <ng-template #inlineTpl let-tokens="tokens">
      @for (token of tokens; track $index) {
        @switch (token.type) {
          @case ("text") {
            {{ token.value }}
          }
          @case ("code") {
            <code class="md-inline-code">{{ token.value }}</code>
          }
          @case ("strong") {
            <strong>
              <ng-container
                *ngTemplateOutlet="
                  inlineTpl;
                  context: { tokens: token.children }
                "
              />
            </strong>
          }
          @case ("em") {
            <em>
              <ng-container
                *ngTemplateOutlet="
                  inlineTpl;
                  context: { tokens: token.children }
                "
              />
            </em>
          }
          @case ("del") {
            <del>
              <ng-container
                *ngTemplateOutlet="
                  inlineTpl;
                  context: { tokens: token.children }
                "
              />
            </del>
          }
          @case ("link") {
            <a [href]="token.href" target="_blank" rel="noopener noreferrer"
              ><ng-container
                *ngTemplateOutlet="
                  inlineTpl;
                  context: { tokens: token.children }
                "
            /></a>
          }
          @case ("image") {
            <img [src]="token.src" [alt]="token.alt" loading="lazy" />
          }
          @case ("br") {
            <br />
          }
        }
      }
    </ng-template>

    <ng-template #blocksTpl let-blocks="blocks">
      @for (block of blocks; track $index) {
        @switch (block.type) {
          @case ("heading") {
            @switch (block.level) {
              @case (1) {
                <h1>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h1>
              }
              @case (2) {
                <h2>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h2>
              }
              @case (3) {
                <h3>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h3>
              }
              @case (4) {
                <h4>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h4>
              }
              @case (5) {
                <h5>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h5>
              }
              @default {
                <h6>
                  <ng-container
                    *ngTemplateOutlet="
                      inlineTpl;
                      context: { tokens: block.tokens }
                    "
                  />
                </h6>
              }
            }
          }
          @case ("paragraph") {
            <p>
              <ng-container
                *ngTemplateOutlet="inlineTpl; context: { tokens: block.tokens }"
              />
            </p>
          }
          @case ("codeBlock") {
            <pre
              class="md-code-block"
            >@if (block.lang) {<div class="text-[11px] uppercase tracking-wide text-primary/70 font-semibold mb-1.5 select-none">{{ block.lang }}</div>}<code>@for (tok of highlight(block.code, block.lang); track $index) {@if (tok.kind === "plain") {{{ tok.value }}} @else {<span [class]="'hl-' + tok.kind">{{ tok.value }}</span>}}</code></pre>
          }
          @case ("blockquote") {
            <blockquote>
              <ng-container
                *ngTemplateOutlet="blocksTpl; context: { blocks: block.blocks }"
              />
            </blockquote>
          }
          @case ("hr") {
            <hr />
          }
          @case ("list") {
            @if (block.ordered) {
              <ol [attr.start]="block.start !== 1 ? block.start : null">
                @for (item of block.items; track $index) {
                  <li>
                    <ng-container
                      *ngTemplateOutlet="
                        inlineTpl;
                        context: { tokens: item.tokens }
                      "
                    />
                    @if (item.children?.length) {
                      <ng-container
                        *ngTemplateOutlet="
                          blocksTpl;
                          context: { blocks: item.children }
                        "
                      />
                    }
                  </li>
                }
              </ol>
            } @else {
              <ul [class.md-task-list]="hasTaskItems(block)">
                @for (item of block.items; track $index) {
                  <li [class.md-task-item]="item.checked !== undefined">
                    @if (item.checked !== undefined) {
                      <input
                        type="checkbox"
                        class="checkbox checkbox-xs checkbox-primary mt-1 shrink-0"
                        [checked]="item.checked"
                        (click)="$event.stopPropagation()"
                        (change)="onTaskToggle(item.lineIndex)"
                      />
                      <span
                        class="min-w-0 flex-1"
                        [class.line-through]="item.checked"
                        [class.opacity-60]="item.checked"
                      >
                        <ng-container
                          *ngTemplateOutlet="
                            inlineTpl;
                            context: { tokens: item.tokens }
                          "
                        />
                        @if (item.children?.length) {
                          <ng-container
                            *ngTemplateOutlet="
                              blocksTpl;
                              context: { blocks: item.children }
                            "
                          />
                        }
                      </span>
                    } @else {
                      <ng-container
                        *ngTemplateOutlet="
                          inlineTpl;
                          context: { tokens: item.tokens }
                        "
                      />
                      @if (item.children?.length) {
                        <ng-container
                          *ngTemplateOutlet="
                            blocksTpl;
                            context: { blocks: item.children }
                          "
                        />
                      }
                    }
                  </li>
                }
              </ul>
            }
          }
          @case ("table") {
            <div class="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    @for (cell of block.header; track $index) {
                      <th [style.text-align]="block.aligns[$index] || 'left'">
                        <ng-container
                          *ngTemplateOutlet="
                            inlineTpl;
                            context: { tokens: cell }
                          "
                        />
                      </th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of block.rows; track $index) {
                    <tr>
                      @for (cell of row; track $index) {
                        <td [style.text-align]="block.aligns[$index] || 'left'">
                          <ng-container
                            *ngTemplateOutlet="
                              inlineTpl;
                              context: { tokens: cell }
                            "
                          />
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      }
    </ng-template>

    @if (blocks().length > 0) {
      <div class="md-preview text-base-content">
        <ng-container
          *ngTemplateOutlet="blocksTpl; context: { blocks: blocks() }"
        />
      </div>
    } @else {
      <div class="text-sm text-base-content/35 select-none">
        {{ emptyText() }}
      </div>
    }
  `,
})
export class NoteMarkdownPreviewComponent {
  content = input<string>("");
  emptyText = input<string>("");
  taskToggle = output<number>();

  readonly blocks = computed<MarkdownBlock[]>(() =>
    parseMarkdown(this.content()),
  );

  hasTaskItems(block: Extract<MarkdownBlock, { type: "list" }>): boolean {
    return block.items.some((item) => item.checked !== undefined);
  }

  highlight(code: string, lang: string): CodeToken[] {
    return highlightCode(code, lang);
  }

  onTaskToggle(lineIndex?: number): void {
    if (lineIndex !== undefined) {
      this.taskToggle.emit(lineIndex);
    }
  }
}

export type { MarkdownInlineToken };
