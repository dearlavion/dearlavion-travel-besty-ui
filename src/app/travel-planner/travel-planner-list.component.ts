import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PaginationComponent } from '../common/pagination/pagination.component';
import { ToastService } from '../common/toast/toast.service';
import { TravelPlan, TravelPlannerService } from './travel-planner.service';
import { TripNamePopupComponent } from './trip-name-popup/trip-name-popup.component';

const PAGE_SIZE = 10;

/** The user's trips: create, open, delete. Editing a trip's contents lives on the detail page. */
@Component({
  selector: 'app-travel-planner-list',
  standalone: true,
  imports: [FormsModule, RouterLink, PaginationComponent, TripNamePopupComponent],
  templateUrl: './travel-planner-list.component.html',
  styleUrl: './travel-planner.component.css',
})
export class TravelPlannerListComponent {
  private readonly planner = inject(TravelPlannerService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly plans = this.planner.plans;

  // ── Search + paging ──────────────────────────────────────────────────────────────────────────
  // Both are client-side: the list is already fully loaded, so filtering it here avoids a round
  // trip per keystroke and keeps the same shape the admin list pages use.
  protected readonly search = signal('');
  protected readonly page = signal(0); // 0-indexed

  /** Matches the trip name and any destination in it, so "Bangkok" finds the trip that visits it. */
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) return this.plans();
    return this.plans().filter(
      (plan) =>
        plan.name.toLowerCase().includes(term) ||
        plan.destinations.some((d) => d.name.toLowerCase().includes(term)),
    );
  });

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  /** Clamped, so deleting the last row on the final page doesn't strand the view past the end. */
  protected readonly currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));
  protected readonly pagedPlans = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.filtered().slice(start, start + PAGE_SIZE);
  });

  protected setSearch(term: string): void {
    this.search.set(term);
    this.page.set(0); // a narrower list makes the old page number meaningless
  }

  protected goToPage(page: number): void {
    this.page.set(Math.max(0, Math.min(page, this.totalPages() - 1)));
  }
  protected readonly loaded = this.planner.loaded;
  protected readonly naming = signal(false);
  protected readonly creating = signal(false);
  protected readonly createError = signal<string | null>(null);
  protected readonly confirmingDeleteId = signal<string | null>(null);

  constructor() {
    this.planner.load().subscribe({ error: () => this.loaded.set(true) });
  }

  protected startNaming(): void {
    this.createError.set(null);
    this.naming.set(true);
  }

  protected cancelNaming(): void {
    this.naming.set(false);
    this.createError.set(null);
  }

  protected create(name: string): void {
    if (this.creating()) return;
    this.creating.set(true);
    this.createError.set(null);
    this.planner.create({ name, destinations: [] }).subscribe({
      // Straight into the new trip, since naming it is only the first step of planning it.
      next: (created) => {
        this.creating.set(false);
        this.naming.set(false);
        this.router.navigate(['/planner', 'itinerary', created.id]);
      },
      // The backend rejects a duplicate name with a usable message — kept in the popup so the name
      // can be corrected there, rather than toasted after the modal has closed.
      error: (e) => {
        this.creating.set(false);
        this.createError.set(e?.error?.message ?? 'Could not create the trip');
      },
    });
  }

  protected remove(plan: TravelPlan): void {
    this.planner.remove(plan.id).subscribe({
      next: () => {
        this.confirmingDeleteId.set(null);
        this.toast.show(`"${plan.name}" deleted`);
      },
      error: () => this.toast.error('Could not delete the trip'),
    });
  }

  /**
   * "Sept 9 – Sept 17", or a placeholder while a trip has no destinations yet. End dates are
   * optional, so this spans whatever dates exist rather than assuming each stay has two.
   */
  protected dateRange(plan: TravelPlan): string {
    const dates = plan.destinations
      .flatMap((d) => [d.startsOn, d.endsOn])
      .filter((d): d is string => !!d)
      .sort();
    if (dates.length === 0) return 'No dates yet';
    const format = (iso: string) =>
      new Date(`${iso}T00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return dates[0] === dates[dates.length - 1]
      ? format(dates[0])
      : `${format(dates[0])} – ${format(dates[dates.length - 1])}`;
  }

  protected activityCount(plan: TravelPlan): number {
    return plan.destinations.reduce((sum, d) => sum + (d.activities?.length ?? 0), 0);
  }
}
