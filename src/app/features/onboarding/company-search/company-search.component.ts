import {ChangeDetectionStrategy, Component, computed, forwardRef, inject, input, output, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {catchError, debounceTime, map, Observable, of, Subject, switchMap, tap} from 'rxjs';
import {CompanyService} from '../company.service';
import {Company} from '../onboarding.models';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

type SearchStatus = 'idle' | 'loading' | 'done' | 'error';

/**
 * Combobox that searches companies by name and emits the selected Company as its form value.
 * Usage: <app-company-search formControlName="company" />
 */
@Component({
  selector: 'app-company-search',
  imports: [],
  templateUrl: './company-search.component.html',
  styleUrl: './company-search.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CompanySearchComponent), multi: true},
  ],
})
export class CompanySearchComponent implements ControlValueAccessor {
  private readonly companyService = inject(CompanyService);

  readonly inputId = input('company');
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);
  /** The user did not find their company; emits the text they searched for. */
  readonly addCompany = output<string>();

  readonly query = signal('');
  readonly selected = signal<Company | null>(null);
  readonly results = signal<Company[]>([]);
  readonly status = signal<SearchStatus>('idle');
  readonly open = signal(false);
  readonly activeIndex = signal(-1);
  readonly disabled = signal(false);

  readonly listboxId = computed(() => `${this.inputId()}-listbox`);
  readonly activeOptionId = computed(() =>
    this.activeIndex() >= 0 ? `${this.inputId()}-option-${this.activeIndex()}` : null,
  );
  /** Panel is shown only when there is something to say (results, loading, empty, error). */
  readonly panelVisible = computed(() => this.open() && this.status() !== 'idle');

  private readonly search$ = new Subject<string>();
  private onChange: (value: Company | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.search$
      .pipe(
        debounceTime(DEBOUNCE_MS),
        map(q => q.trim()),
        // switchMap cancels the previous request while the user keeps typing.
        switchMap(q => (q.length < MIN_QUERY_LENGTH ? of(null) : this.search(q))),
        takeUntilDestroyed(),
      )
      .subscribe(results => {
        if (results === null) {
          this.results.set([]);
          this.status.set('idle');
          return;
        }
        this.results.set(results);
        this.activeIndex.set(results.length ? 0 : -1);
      });
  }

  onInput(value: string): void {
    this.query.set(value);
    this.open.set(true);
    this.activeIndex.set(-1);

    // Editing the text invalidates the previous selection.
    if (this.selected()) {
      this.selected.set(null);
      this.onChange(null);
    }
    this.search$.next(value);
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.results().length;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        if (count) this.activeIndex.update(i => (i + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) this.activeIndex.update(i => (i <= 0 ? count - 1 : i - 1));
        break;
      case 'Enter':
        // Pick the highlighted option instead of submitting the parent form.
        if (this.panelVisible() && this.activeIndex() >= 0) {
          event.preventDefault();
          this.select(this.results()[this.activeIndex()]);
        }
        break;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.open.set(false);
        }
        break;
    }
  }

  onFocus(): void {
    if (!this.selected() && this.results().length) {
      this.open.set(true);
    }
  }

  onBlur(): void {
    this.open.set(false);
    this.onTouched();
  }

  select(company: Company): void {
    this.selected.set(company);
    this.query.set(company.name);
    this.open.set(false);
    this.onChange(company);
  }

  requestAdd(): void {
    this.open.set(false);
    this.addCompany.emit(this.query().trim());
  }

  // ControlValueAccessor

  writeValue(value: Company | null): void {
    this.selected.set(value);
    this.query.set(value?.name ?? '');
  }

  registerOnChange(fn: (value: Company | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  private search(name: string): Observable<Company[]> {
    this.status.set('loading');
    return this.companyService.searchByName(name).pipe(
      tap(() => this.status.set('done')),
      catchError(() => {
        this.status.set('error');
        return of([]);
      }),
    );
  }
}
