import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Title } from "@angular/platform-browser";
import { Router } from "@angular/router";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { heroArrowLeft } from "@ng-icons/heroicons/outline";
import { I18nService } from "@app/services/i18n.service";
import { SettingsService } from "@app/services/settings.service";
import {
  computeTextDiff,
  DiffCompareMode,
  DiffShowLinesMode,
} from "./text-diff-engine";

@Component({
  selector: "app-text-diff",
  standalone: true,
  imports: [NgIcon],
  providers: [provideIcons({ heroArrowLeft })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .text-diff-workspace {
        font-family:
          ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
          "Liberation Mono", "Courier New", monospace;
      }

      .diff-removed {
        background-color: #f8b4b4;
        border: 1px solid #ef4444;
        color: #1c1b19;
        padding: 1px 0;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }

      .diff-added {
        background-color: #86efac;
        border: 1px solid #22c55e;
        color: #1c1b19;
        padding: 1px 0;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }

      :host-context([data-theme="dark"]) .diff-removed {
        background-color: rgb(239 68 68 / 0.28);
        border-color: rgb(248 113 113 / 0.7);
        color: #fecaca;
      }

      :host-context([data-theme="dark"]) .diff-added {
        background-color: rgb(34 197 94 / 0.25);
        border-color: rgb(74 222 128 / 0.7);
        color: #bbf7d0;
      }
    `,
  ],
  template: `
    <div
      class="min-h-screen flex flex-col bg-base-200 text-base-content px-4 sm:px-6 md:px-10 lg:px-12 py-3"
    >
      <!-- Top Header -->
      <header
        class="shrink-0 flex items-center justify-between gap-3 pb-3 select-none"
      >
        <div class="flex items-center gap-2.5">
          <button
            type="button"
            class="surface-quiet elev-1 h-7 px-2.5 rounded-lg flex items-center gap-1 text-xs text-ink-2 hover:text-base-content hover:bg-chip transition-colors cursor-pointer"
            (click)="goBack()"
          >
            <ng-icon name="heroArrowLeft" class="w-3.5 h-3.5" />
            <span>{{ i18n.t("back") }}</span>
          </button>
          <h1 class="text-sm font-semibold text-base-content">
            {{ i18n.t("toolTextDiff") }}
          </h1>
        </div>
      </header>

      <!-- Main Workspace -->
      <main class="text-diff-workspace flex-1 flex flex-col gap-5 pb-8">
        <!-- Dual Inputs + Center Actions -->
        <section class="flex flex-col md:flex-row items-stretch gap-2.5">
          <!-- Version A -->
          <div class="flex-1 min-w-0 flex flex-col">
            <div class="flex items-center gap-2 mb-1.5 select-none">
              <label for="text-diff-input-a" class="text-sm text-base-content">
                {{ i18n.t("textDiffVersionA") }}
              </label>
              <button
                type="button"
                class="p-1 text-base-content/80 hover:text-base-content hover:bg-base-content/10 transition-colors cursor-pointer"
                (click)="triggerFileUpload('A')"
                [title]="i18n.t('textDiffUploadFile')"
                [attr.aria-label]="i18n.t('textDiffUploadFile')"
              >
                <svg
                  class="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
                  />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M12 18v-6" />
                  <path d="m9.5 14.5 2.5-2.5 2.5 2.5" />
                </svg>
              </button>
              <input
                #fileInputA
                type="file"
                class="hidden"
                accept="text/*,.txt,.md,.json,.js,.ts,.html,.css,.scss,.xml,.yaml,.yml,.csv,.log,.sql,.py,.java,.go,.rs,.c,.cpp,.h,.sh"
                (change)="onFileSelected('A', $event)"
              />
            </div>

            <textarea
              id="text-diff-input-a"
              class="w-full h-56 p-3 bg-base-100 border border-base-content/55 focus:border-base-content text-sm leading-relaxed text-base-content resize-y rounded-none"
              spellcheck="false"
              autocomplete="off"
              [value]="textA()"
              (input)="onTextAInput($event)"
            ></textarea>

            <div
              class="text-right text-xs tabular-nums text-base-content/85 mt-1 select-none"
            >
              {{ textA().length }}
            </div>
          </div>

          <!-- Middle Actions: Swap & Clear -->
          <div
            class="flex md:flex-col items-center justify-center md:justify-start gap-3 md:pt-9 px-1 shrink-0 select-none"
          >
            <button
              type="button"
              class="p-1.5 text-base-content/80 hover:text-base-content hover:bg-base-content/10 transition-colors cursor-pointer"
              (click)="swapTexts()"
              [title]="i18n.t('textDiffSwap')"
              [attr.aria-label]="i18n.t('textDiffSwap')"
            >
              <svg
                class="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M4 9h16" />
                <path d="m16 5 4 4-4 4" />
                <path d="M20 15H4" />
                <path d="m8 11-4 4 4 4" />
              </svg>
            </button>

            <button
              type="button"
              class="p-1.5 text-base-content/80 hover:text-error hover:bg-error/10 transition-colors cursor-pointer"
              (click)="clearAll()"
              [title]="i18n.t('textDiffClear')"
              [attr.aria-label]="i18n.t('textDiffClear')"
            >
              <svg
                class="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
              </svg>
            </button>
          </div>

          <!-- Version B -->
          <div class="flex-1 min-w-0 flex flex-col">
            <div class="flex items-center gap-2 mb-1.5 select-none">
              <label for="text-diff-input-b" class="text-sm text-base-content">
                {{ i18n.t("textDiffVersionB") }}
              </label>
              <button
                type="button"
                class="p-1 text-base-content/80 hover:text-base-content hover:bg-base-content/10 transition-colors cursor-pointer"
                (click)="triggerFileUpload('B')"
                [title]="i18n.t('textDiffUploadFile')"
                [attr.aria-label]="i18n.t('textDiffUploadFile')"
              >
                <svg
                  class="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
                  />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M12 18v-6" />
                  <path d="m9.5 14.5 2.5-2.5 2.5 2.5" />
                </svg>
              </button>
              <input
                #fileInputB
                type="file"
                class="hidden"
                accept="text/*,.txt,.md,.json,.js,.ts,.html,.css,.scss,.xml,.yaml,.yml,.csv,.log,.sql,.py,.java,.go,.rs,.c,.cpp,.h,.sh"
                (change)="onFileSelected('B', $event)"
              />
            </div>

            <textarea
              id="text-diff-input-b"
              class="w-full h-56 p-3 bg-base-100 border border-base-content/55 focus:border-base-content text-sm leading-relaxed text-base-content resize-y rounded-none"
              spellcheck="false"
              autocomplete="off"
              [value]="textB()"
              (input)="onTextBInput($event)"
            ></textarea>

            <div
              class="text-right text-xs tabular-nums text-base-content/85 mt-1 select-none"
            >
              {{ textB().length }}
            </div>
          </div>
        </section>

        <!-- Compare & Display Options -->
        <section class="flex flex-col gap-3.5 select-none text-sm">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-base-content mr-1">
              {{ i18n.t("textDiffCompareBy") }}:
            </span>
            @for (opt of compareModes; track opt.value) {
              <button
                type="button"
                class="px-2.5 py-1 border transition-colors cursor-pointer rounded-none"
                [class.border-base-content/60]="compareMode() === opt.value"
                [class.bg-base-100/60]="compareMode() === opt.value"
                [class.text-base-content]="compareMode() === opt.value"
                [class.border-transparent]="compareMode() !== opt.value"
                [class.text-base-content/80]="compareMode() !== opt.value"
                [class.hover:bg-base-content/5]="compareMode() !== opt.value"
                [attr.aria-pressed]="compareMode() === opt.value"
                (click)="setCompareMode(opt.value)"
              >
                {{ i18n.t(opt.labelKey) }}
              </button>
            }
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <span class="text-base-content mr-1">
              {{ i18n.t("textDiffShowLines") }}:
            </span>
            @for (opt of showLinesModes; track opt.value) {
              <button
                type="button"
                class="px-2.5 py-1 border transition-colors cursor-pointer rounded-none"
                [class.border-base-content/60]="showLinesMode() === opt.value"
                [class.bg-base-100/60]="showLinesMode() === opt.value"
                [class.text-base-content]="showLinesMode() === opt.value"
                [class.border-transparent]="showLinesMode() !== opt.value"
                [class.text-base-content/80]="showLinesMode() !== opt.value"
                [class.hover:bg-base-content/5]="showLinesMode() !== opt.value"
                [attr.aria-pressed]="showLinesMode() === opt.value"
                (click)="setShowLinesMode(opt.value)"
              >
                {{ i18n.t(opt.labelKey) }}
              </button>
            }
          </div>
        </section>

        <!-- Result -->
        <section class="flex flex-col gap-1.5">
          <div class="text-sm text-base-content select-none">
            {{ i18n.t("textDiffResult") }}
          </div>
          <div
            class="w-full min-h-[56px] p-3 border border-base-content/55 bg-base-200/40 text-sm leading-7 whitespace-pre-wrap break-words rounded-none"
            data-testid="diff-result"
          >
            @if (diffResult().visibleLines.length > 0) {
              @for (line of diffResult().visibleLines; track $index) {
                <div class="min-h-[1.75em]">
                  @for (seg of line.segments; track $index) {
                    @if (seg.type === "removed") {
                      <span class="diff-removed">{{ seg.value }}</span>
                    } @else if (seg.type === "added") {
                      <span class="diff-added">{{ seg.value }}</span>
                    } @else {
                      <span>{{ seg.value }}</span>
                    }
                  }
                </div>
              }
            } @else if (
              showLinesMode() === "changed" &&
              (textA().length > 0 || textB().length > 0)
            ) {
              <span class="text-base-content/50">
                {{ i18n.t("textDiffNoDifferences") }}
              </span>
            }
          </div>
        </section>
      </main>
    </div>
  `,
})
export class TextDiffComponent implements OnInit {
  private router = inject(Router);
  private titleService = inject(Title);
  private settingsService = inject(SettingsService);
  public i18n = inject(I18nService);
  private destroyRef = inject(DestroyRef);

  private fileInputARef = viewChild<ElementRef<HTMLInputElement>>("fileInputA");
  private fileInputBRef = viewChild<ElementRef<HTMLInputElement>>("fileInputB");

  textA = signal("");
  textB = signal("");
  compareMode = signal<DiffCompareMode>("word");
  showLinesMode = signal<DiffShowLinesMode>("all");

  readonly compareModes: ReadonlyArray<{
    value: DiffCompareMode;
    labelKey: string;
  }> = [
    { value: "word", labelKey: "textDiffModeWord" },
    { value: "char", labelKey: "textDiffModeChar" },
    { value: "line", labelKey: "textDiffModeLine" },
  ];

  readonly showLinesModes: ReadonlyArray<{
    value: DiffShowLinesMode;
    labelKey: string;
  }> = [
    { value: "all", labelKey: "textDiffShowAll" },
    { value: "changed", labelKey: "textDiffShowOnlyChanged" },
  ];

  diffResult = computed(() =>
    computeTextDiff(
      this.textA(),
      this.textB(),
      this.compareMode(),
      this.showLinesMode(),
    ),
  );

  private previousTitle = "";

  constructor() {
    this.previousTitle = this.titleService.getTitle();
    effect(() => {
      this.titleService.setTitle(this.i18n.t("toolTextDiff"));
    });
    this.destroyRef.onDestroy(() => {
      this.titleService.setTitle(this.previousTitle);
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(this.i18n.t("toolTextDiff"));

    this.settingsService.settingsSource
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((settings) => {
        document.documentElement.setAttribute(
          "data-theme",
          settings.theme || "light",
        );
        if (settings.language) {
          this.i18n.setLanguage(settings.language);
        }
      });
  }

  onTextAInput(event: Event): void {
    this.textA.set((event.target as HTMLTextAreaElement).value);
  }

  onTextBInput(event: Event): void {
    this.textB.set((event.target as HTMLTextAreaElement).value);
  }

  setCompareMode(mode: DiffCompareMode): void {
    this.compareMode.set(mode);
  }

  setShowLinesMode(mode: DiffShowLinesMode): void {
    this.showLinesMode.set(mode);
  }

  swapTexts(): void {
    const a = this.textA();
    const b = this.textB();
    this.textA.set(b);
    this.textB.set(a);
  }

  clearAll(): void {
    this.textA.set("");
    this.textB.set("");
  }

  triggerFileUpload(side: "A" | "B"): void {
    const input =
      side === "A"
        ? this.fileInputARef()?.nativeElement
        : this.fileInputBRef()?.nativeElement;
    input?.click();
  }

  async onFileSelected(side: "A" | "B", event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      if (side === "A") {
        this.textA.set(content);
      } else {
        this.textB.set(content);
      }
    } finally {
      input.value = "";
    }
  }

  goBack(): void {
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/index.html");
    }
    void this.router.navigate(["/new-tab"]);
  }
}
