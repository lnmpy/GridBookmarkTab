import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { TextDiffComponent } from "./text-diff.component";

describe("TextDiffComponent", () => {
  let fixture: ComponentFixture<TextDiffComponent>;
  let component: TextDiffComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TextDiffComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TextDiffComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should render diff highlights for Version A and Version B", () => {
    component.textA.set("hello world, game over");
    component.textB.set("hello, gg over");
    fixture.detectChanges();

    const resultEl: HTMLElement = fixture.nativeElement.querySelector(
      '[data-testid="diff-result"]',
    );
    const removed = Array.from(resultEl.querySelectorAll(".diff-removed")).map(
      (el) => el.textContent,
    );
    const added = Array.from(resultEl.querySelectorAll(".diff-added")).map(
      (el) => el.textContent,
    );

    expect(removed).toEqual([" world", "game"]);
    expect(added).toEqual(["gg"]);
  });

  it("should swap and clear inputs", () => {
    component.textA.set("first");
    component.textB.set("second");
    component.swapTexts();

    expect(component.textA()).toBe("second");
    expect(component.textB()).toBe("first");

    component.clearAll();
    expect(component.textA()).toBe("");
    expect(component.textB()).toBe("");
  });

  it("should switch compare mode and show lines mode", () => {
    component.textA.set("same\nold line");
    component.textB.set("same\nnew line");
    component.setCompareMode("line");
    component.setShowLinesMode("changed");
    fixture.detectChanges();

    expect(component.diffResult().visibleLines.length).toBe(2);
    expect(component.diffResult().visibleLines[0].segments[0]).toEqual({
      type: "removed",
      value: "old line",
    });
    expect(component.diffResult().visibleLines[1].segments[0]).toEqual({
      type: "added",
      value: "new line",
    });
  });
});
