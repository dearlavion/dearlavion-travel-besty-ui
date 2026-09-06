import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ToastService } from '../common/toast/toast.service';
import { PlannedActivity, PlannedDestination, TravelPlan, TravelPlannerService } from './travel-planner.service';
import { downloadTripCsv, downloadTripPdf } from './travel-planner-export';
import { downloadTripCreativePdf } from './travel-planner-creative-export';
import { TripNamePopupComponent } from './trip-name-popup/trip-name-popup.component';

// The same tints the kit cards use (see my-kit.component.ts), so a trip looks like it belongs to
// the rest of the app rather than introducing a second palette.
const DESTINATION_TINTS = [
  'var(--tint-blue)',
  'var(--tint-green)',
  'var(--tint-marigold)',
  'var(--tint-lavender)',
  'var(--tint-pink)',
  'var(--tint-yellow)',
  'var(--tint-violet)',
];

/**
 * Edits one trip. The whole tree is held as a local draft and saved in a single PUT — the backend
 * replaces the plan wholesale, so a save is atomic and there is no half-updated state to reason
 * about if the user adds a destination and removes an activity before pressing save.
 */
@Component({
  selector: 'app-travel-planner-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, TripNamePopupComponent],
  templateUrl: './travel-planner-detail.component.html',
  styleUrl: './travel-planner.component.css',
})
export class TravelPlannerDetailComponent {
  private readonly planner = inject(TravelPlannerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly paramMap = toSignal(this.route.paramMap);
  protected readonly planId = computed(() => this.paramMap()?.get('id') ?? '');

  protected readonly name = signal('');
  protected readonly destinations = signal<PlannedDestination[]>([]);
  protected readonly loaded = signal(false);
  protected readonly saving = signal(false);
  protected readonly notFound = signal(false);

  // "Plan a new trip" without leaving for the list first — it needs a name up front, since the name
  // is the one field that must be unique.
  protected readonly namingNewTrip = signal(false);
  protected readonly creating = signal(false);
  /** Surfaced inside the popup, so a duplicate name is answered where it was typed. */
  protected readonly createError = signal<string | null>(null);
  protected readonly confirmingDelete = signal(false);
  // Opens read-only: a saved trip is usually something you're consulting, not editing, and a page
  // full of live inputs invites accidental changes when you only meant to look.
  protected readonly editing = signal(false);
  /** The last saved state, so Cancel can put it back without a round trip. */
  private pristine: TravelPlan | null = null;
  protected readonly deleting = signal(false);
  protected readonly exportOpen = signal(false);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.notFound.set(true);
      return;
    }
    this.planner.get(id).subscribe({
      next: (plan) => {
        this.pristine = plan;
        this.name.set(plan.name);
        this.destinations.set(plan.destinations ?? []);
        this.loaded.set(true);
        // A trip with no destinations has nothing to show, which is exactly its state right after
        // creation — open straight into editing rather than on an empty page behind a button.
        if ((plan.destinations ?? []).length === 0) this.editing.set(true);
      },
      error: () => {
        this.notFound.set(true);
        this.loaded.set(true);
      },
    });
  }

  // ── Destinations ─────────────────────────────────────────────────────────────────────────────

  protected addDestination(): void {
    this.destinations.update((list) => [
      ...list,
      { name: '', startsOn: '', endsOn: null, activities: [] },
    ]);
  }

  protected removeDestination(index: number): void {
    this.destinations.update((list) => list.filter((_, i) => i !== index));
    this.touched.set(new Set()); // indices shifted; stale keys would flag the wrong rows
  }

  protected patchDestination(index: number, patch: Partial<PlannedDestination>): void {
    this.destinations.update((list) => list.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  }

  // ── Activities ───────────────────────────────────────────────────────────────────────────────

  protected addActivity(destIndex: number): void {
    this.destinations.update((list) =>
      list.map((d, i) =>
        i === destIndex
          ? { ...d, activities: [...d.activities, { name: '', description: '', startsAt: '', endsAt: null }] }
          : d,
      ),
    );
  }

  protected removeActivity(destIndex: number, actIndex: number): void {
    this.destinations.update((list) =>
      list.map((d, i) => (i === destIndex ? { ...d, activities: d.activities.filter((_, a) => a !== actIndex) } : d)),
    );
    this.touched.set(new Set()); // indices shifted; stale keys would flag the wrong rows
  }

  protected patchActivity(destIndex: number, actIndex: number, patch: Partial<PlannedActivity>): void {
    this.destinations.update((list) =>
      list.map((d, i) =>
        i === destIndex
          ? { ...d, activities: d.activities.map((a, x) => (x === actIndex ? { ...a, ...patch } : a)) }
          : d,
      ),
    );
  }

  // ── Save ─────────────────────────────────────────────────────────────────────────────────────

  // ── Validation ───────────────────────────────────────────────────────────────────────────────
  // Errors render under the field they belong to, and only after the user has left it — flagging
  // "needs a name" while someone is still typing the name is noise, not help.
  //
  // Keyed by position rather than row id, because a row the user just added has no id yet. Removing
  // a row shifts every index after it, so the touched set is cleared there; appending doesn't shift
  // anything, so it isn't.
  private readonly touched = signal<ReadonlySet<string>>(new Set());

  protected markTouched(key: string): void {
    this.touched.update((set) => new Set(set).add(key));
  }

  private isTouched(key: string): boolean {
    return this.touched().has(key);
  }

  protected destinationNameError(index: number): string | null {
    const destination = this.destinations()[index];
    if (!destination || !this.isTouched(`d${index}.name`)) return null;
    return destination.name.trim() ? null : 'This destination needs a name.';
  }

  protected destinationDateError(index: number): string | null {
    const destination = this.destinations()[index];
    if (!destination || !this.isTouched(`d${index}.dates`)) return null;
    if (!destination.startsOn) return 'Pick a start date.';
    // Both sides checked explicitly: '' < '2026-09-09' is true in JS, so a blank end would read as
    // "earlier" now that it's allowed to be missing.
    if (destination.endsOn && destination.endsOn < destination.startsOn) {
      return 'This ends before it starts.';
    }
    return null;
  }

  protected activityNameError(destIndex: number, actIndex: number): string | null {
    const destination = this.destinations()[destIndex];
    const activity = destination?.activities[actIndex];
    if (!activity || !this.isTouched(`a${destIndex}.${actIndex}.name`)) return null;

    const name = activity.name.trim();
    if (!name) return 'This activity needs a name.';
    // Matches the server: unique within this destination only, so the same activity may appear
    // under two separate stays in the same city.
    const duplicate = destination.activities.some(
      (other, i) => i !== actIndex && other.name.trim().toLowerCase() === name.toLowerCase(),
    );
    return duplicate ? 'Another activity here already has this name.' : null;
  }

  protected activityTimeError(destIndex: number, actIndex: number): string | null {
    const activity = this.destinations()[destIndex]?.activities[actIndex];
    if (!activity || !this.isTouched(`a${destIndex}.${actIndex}.time`)) return null;
    if (!activity.startsAt) return 'Pick a start time.';
    if (activity.endsAt && activity.endsAt < activity.startsAt) return 'This ends before it starts.';
    return null;
  }

  /** Whether anything is wrong, regardless of what has been touched — drives the save attempt. */
  private readonly hasErrors = computed<boolean>(() => {
    if (!this.name().trim()) return true;
    return this.destinations().some((destination) => {
      if (!destination.name.trim() || !destination.startsOn) return true;
      if (destination.endsOn && destination.endsOn < destination.startsOn) return true;

      const names = new Set<string>();
      return destination.activities.some((activity) => {
        const name = activity.name.trim();
        if (!name || !activity.startsAt) return true;
        if (activity.endsAt && activity.endsAt < activity.startsAt) return true;
        if (names.has(name.toLowerCase())) return true;
        names.add(name.toLowerCase());
        return false;
      });
    });
  });

  /** Reveals every error at once, so a failed save can't leave the user hunting. */
  private touchEverything(): void {
    const keys = new Set<string>();
    this.destinations().forEach((destination, d) => {
      keys.add(`d${d}.name`);
      keys.add(`d${d}.dates`);
      destination.activities.forEach((_, a) => {
        keys.add(`a${d}.${a}.name`);
        keys.add(`a${d}.${a}.time`);
      });
    });
    this.touched.set(keys);
  }

  protected save(): void {
    if (this.saving()) return;
    if (this.hasErrors()) {
      this.touchEverything();
      this.toast.error('Some entries need fixing — see the highlighted fields.');
      return;
    }

    this.saving.set(true);
    this.planner.update(this.planId(), { name: this.name().trim(), destinations: this.destinations() }).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.pristine = saved;
        this.editing.set(false);
        this.toast.show('Trip saved');
      },
      error: (e) => {
        this.saving.set(false);
        this.toast.error(e?.error?.message ?? 'Could not save the trip');
      },
    });
  }

  /** Exports what's on screen, including unsaved edits — the alternative is silently exporting
   *  something different from what the user is looking at. */
  private currentPlan(): TravelPlan {
    return {
      id: this.planId(),
      name: this.name().trim(),
      destinations: this.destinations(),
    };
  }

  protected exportCsv(): void {
    this.exportOpen.set(false);
    downloadTripCsv(this.currentPlan());
  }

  protected exportPdf(): void {
    this.exportOpen.set(false);
    downloadTripPdf(this.currentPlan()).catch(() => this.toast.error('Could not build the PDF'));
  }

  /** Rasterizing the scrapbook template (html2canvas) takes noticeably longer than the hand-drawn
   *  table PDF, so this gets its own loading flag rather than reusing a generic "busy" signal. */
  protected readonly buildingCreativePdf = signal(false);

  protected exportCreativePdf(): void {
    this.exportOpen.set(false);
    this.buildingCreativePdf.set(true);
    downloadTripCreativePdf(this.currentPlan())
      .catch(() => this.toast.error('Could not build the creative PDF'))
      .finally(() => this.buildingCreativePdf.set(false));
  }

  protected startEditing(): void {
    this.editing.set(true);
  }

  /** Restores the last saved state rather than keeping half-made edits around invisibly. */
  protected cancelEditing(): void {
    if (this.pristine) {
      this.name.set(this.pristine.name);
      this.destinations.set(this.pristine.destinations ?? []);
    }
    this.editing.set(false);
    this.confirmingDelete.set(false);
  }

  protected tintFor(index: number): string {
    return DESTINATION_TINTS[index % DESTINATION_TINTS.length];
  }

  /** "Sept 9 – Sept 10", or just "Sept 9" when there's no end. */
  protected destinationDates(destination: PlannedDestination): string {
    if (!destination.startsOn) return 'No dates yet';
    const from = this.formatDate(destination.startsOn);
    return destination.endsOn && destination.endsOn !== destination.startsOn
      ? `${from} – ${this.formatDate(destination.endsOn)}`
      : from;
  }

  /** "Sept 9, 1:00 PM – 5:00 PM", collapsing the date when both ends fall on the same day. */
  protected activityWhen(activity: PlannedActivity): string {
    if (!activity.startsAt) return '';
    const start = `${this.formatDate(activity.startsAt)}, ${this.formatTime(activity.startsAt)}`;
    if (!activity.endsAt) return start;
    const sameDay = activity.startsAt.slice(0, 10) === activity.endsAt.slice(0, 10);
    return sameDay
      ? `${start} – ${this.formatTime(activity.endsAt)}`
      : `${start} – ${this.formatDate(activity.endsAt)}, ${this.formatTime(activity.endsAt)}`;
  }

  private formatDate(iso: string): string {
    const date = new Date(iso.length === 10 ? `${iso}T00:00` : iso);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  private formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  protected deleteTrip(): void {
    if (this.deleting()) return;
    this.deleting.set(true);
    this.planner.remove(this.planId()).subscribe({
      next: () => {
        // Straight back to the list — staying on a page whose trip no longer exists would just
        // render the "doesn't exist, or isn't yours" state.
        this.toast.show('Trip deleted');
        this.router.navigate(['/planner', 'itinerary']);
      },
      error: () => {
        this.deleting.set(false);
        this.toast.error('Could not delete the trip');
      },
    });
  }

  protected browseTrips(): void {
    this.router.navigate(['/planner', 'itinerary']);
  }

  protected startNewTrip(): void {
    this.createError.set(null);
    this.namingNewTrip.set(true);
  }

  protected cancelNewTrip(): void {
    this.namingNewTrip.set(false);
    this.createError.set(null);
  }

  /** Creates the trip and opens it, so "plan a new trip" lands somewhere useful rather than back
   *  on the list with one more row. Unsaved edits to the current trip are left behind — see the
   *  warning shown alongside the button. */
  protected createNewTrip(name: string): void {
    if (this.creating()) return;
    this.creating.set(true);
    this.createError.set(null);
    this.planner.create({ name, destinations: [] }).subscribe({
      next: (created) => {
        this.creating.set(false);
        this.namingNewTrip.set(false);
        this.router.navigate(['/planner', 'itinerary', created.id]);
      },
      // Kept in the popup rather than toasted: the modal stays open so the name can be corrected.
      error: (e) => {
        this.creating.set(false);
        this.createError.set(e?.error?.message ?? 'Could not create the trip');
      },
    });
  }
}
