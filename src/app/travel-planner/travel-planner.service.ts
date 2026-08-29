import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

/** One thing to do — an appointment, so it carries a clock. */
export interface PlannedActivity {
  /** Absent on a row the user just added; the backend generates one on save. */
  id?: string;
  name: string;
  description?: string;
  /** `YYYY-MM-DDTHH:mm`, exactly what <input type="datetime-local"> emits. */
  startsAt: string;
  /** Optional — an entry can be a moment rather than a span, or not yet decided. */
  endsAt?: string | null;
}

/** Somewhere the traveller stays — measured in days, so no clock. */
export interface PlannedDestination {
  id?: string;
  name: string;
  /** `YYYY-MM-DD`, exactly what <input type="date"> emits. */
  startsOn: string;
  /** Optional — a single-day stop has no meaningful end. */
  endsOn?: string | null;
  activities: PlannedActivity[];
}

export interface TravelPlan {
  id: string;
  name: string;
  destinations: PlannedDestination[];
  createdAt?: string;
  updatedAt?: string;
}

/** What the API accepts for create/update — the whole tree, saved as one unit. */
export type TravelPlanInput = Pick<TravelPlan, 'name' | 'destinations'>;

const API_BASE = `${environment.apiUrl}/travel-plans`;

/**
 * The logged-in user's trips. Every endpoint is auth-scoped server-side, so there is no need to pass
 * a user id — and no way to read someone else's plan by guessing an id.
 *
 * <p>Dates are plain local strings end to end: the browser's date/datetime-local inputs produce
 * exactly the shape Java's LocalDate/LocalDateTime parse, so nothing converts timezones anywhere.
 * "1 PM" stays 1 PM wherever it's read.
 */
@Injectable({ providedIn: 'root' })
export class TravelPlannerService {
  private readonly http = inject(HttpClient);

  readonly plans = signal<TravelPlan[]>([]);
  readonly loaded = signal(false);

  load(): Observable<TravelPlan[]> {
    return this.http.get<TravelPlan[]>(API_BASE).pipe(
      tap((plans) => {
        this.plans.set(plans);
        this.loaded.set(true);
      }),
    );
  }

  get(id: string): Observable<TravelPlan> {
    return this.http.get<TravelPlan>(`${API_BASE}/${id}`);
  }

  create(plan: TravelPlanInput): Observable<TravelPlan> {
    return this.http.post<TravelPlan>(API_BASE, plan).pipe(tap((created) => this.plans.update((list) => [created, ...list])));
  }

  /** Replaces the name and the whole destination/activity tree — the form saves as a unit. */
  update(id: string, plan: TravelPlanInput): Observable<TravelPlan> {
    return this.http
      .put<TravelPlan>(`${API_BASE}/${id}`, plan)
      .pipe(tap((saved) => this.plans.update((list) => list.map((p) => (p.id === id ? saved : p)))));
  }

  remove(id: string): Observable<void> {
    return this.http
      .delete<void>(`${API_BASE}/${id}`)
      .pipe(tap(() => this.plans.update((list) => list.filter((p) => p.id !== id))));
  }
}
