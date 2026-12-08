import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, WritableSignal, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { MasterDataService } from '../../common/master-data/master-data.service';
import { ExplainAnswers, ExplainResponse, SurveyExplainService } from './survey-explain.service';

// "Try a trip": an admin picks the answers a shopper would give and sees the kit the survey would
// build, with the points behind every item, plus every product that was left out and why. Reads
// only — nothing is saved, and it uses the same cached catalog as the real survey.
@Component({
  selector: 'app-admin-try-trip',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './admin-try-trip.component.html',
  styleUrl: './admin-try-trip.component.css',
})
export class AdminTryTripComponent {
  private readonly explainService = inject(SurveyExplainService);
  private readonly masterData = inject(MasterDataService);

  protected readonly mockMode = environment.useMockData;

  protected readonly destinationOptions = computed(() => this.masterData.forType('destination'));
  protected readonly seasonOptions = computed(() => this.masterData.forType('season'));
  protected readonly partyOptions = computed(() => this.masterData.forType('party'));
  protected readonly durationOptions = computed(() => this.masterData.forType('duration'));
  protected readonly transportationOptions = computed(() => this.masterData.forType('transportation'));
  protected readonly genderOptions = computed(() => this.masterData.forType('gender'));
  protected readonly activityOptions = computed(() => this.masterData.forType('activity'));
  protected readonly kitCategoryOptions = computed(() => this.masterData.forType('kitCategory'));

  protected readonly destinations = signal<string[]>([]);
  protected readonly season = signal('');
  protected readonly party = signal('');
  protected readonly partySize = signal(4);
  // Duration's stable code, not its label — the backend only accepts the four codes.
  protected readonly duration = signal('');
  protected readonly transportation = signal('');
  protected readonly gender = signal('');
  protected readonly activities = signal<string[]>([]);
  protected readonly kits = signal<string[]>([]);

  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<ExplainResponse | null>(null);

  protected readonly canRun = computed(
    () => !this.mockMode && !this.loading() && !!this.season() && !!this.party() && !!this.duration(),
  );

  protected readonly skippedGroups = computed(() => {
    const e = this.result()?.explanation;
    if (!e) return [];
    return [
      {
        key: 'excluded',
        title: 'Ruled out',
        hint: 'Tagged only for other destinations, seasons or parties than this trip.',
        items: e.excluded,
      },
      {
        key: 'nothingMatched',
        title: 'Matched nothing',
        hint: 'Allowed on this trip, but matched none of its answers, so never recommended.',
        items: e.nothingMatched,
      },
      {
        key: 'noRoom',
        title: 'Did not fit',
        hint: 'Earned points but was left out: kit full, category limit or related-items limit.',
        items: e.noRoom,
      },
      {
        key: 'neverRecommendable',
        title: 'Can never be recommended',
        hint: 'No tag could match any trip. Add destinations, activities or kit categories.',
        items: e.neverRecommendable,
      },
    ];
  });

  protected toggle(list: WritableSignal<string[]>, value: string): void {
    list.update((current) => (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]));
  }

  protected has(list: string[], value: string): boolean {
    return list.includes(value);
  }

  protected onSelect(target: WritableSignal<string>, event: Event): void {
    target.set((event.target as HTMLSelectElement).value);
  }

  protected onPartySize(event: Event): void {
    const n = Number((event.target as HTMLInputElement).value);
    this.partySize.set(Number.isFinite(n) ? Math.min(12, Math.max(1, Math.round(n))) : 1);
  }

  protected run(): void {
    if (!this.canRun()) return;
    const answers: ExplainAnswers = {
      destinations: this.destinations(),
      season: this.season(),
      party: this.party(),
      partySize: this.party() === 'Group' ? this.partySize() : undefined,
      duration: this.duration(),
      activities: this.activities(),
      transportation: this.transportation() || undefined,
      gender: this.gender() || undefined,
      priorityCategories: this.kits(),
    };
    this.loading.set(true);
    this.error.set(null);
    this.explainService.explain(answers).subscribe({
      next: (res) => {
        this.result.set(res);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.result.set(null);
        this.loading.set(false);
        this.error.set(this.messageFor(err));
      },
    });
  }

  private messageFor(err: HttpErrorResponse): string {
    if (err.status === 403) return 'You need the BASIC_READ permission to try a trip.';
    if (err.status === 401) return 'Your session has expired. Log in again.';
    if (err.status === 404) return 'The store service does not have this feature yet. Deploy a newer version of it.';
    return 'Could not run the trip. Try again.';
  }
}
