import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ToastService } from '../common/toast/toast.service';
import { TravelPlan, TravelPlannerService } from './travel-planner.service';

/** The user's trips: create, open, delete. Editing a trip's contents lives on the detail page. */
@Component({
  selector: 'app-travel-planner-list',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './travel-planner-list.component.html',
  styleUrl: './travel-planner.component.css',
})
export class TravelPlannerListComponent {
  private readonly planner = inject(TravelPlannerService);
  private readonly toast = inject(ToastService);

  protected readonly plans = this.planner.plans;
  protected readonly loaded = this.planner.loaded;
  protected readonly newName = signal('');
  protected readonly creating = signal(false);
  protected readonly confirmingDeleteId = signal<string | null>(null);

  constructor() {
    this.planner.load().subscribe({ error: () => this.loaded.set(true) });
  }

  protected create(): void {
    const name = this.newName().trim();
    if (!name || this.creating()) return;

    this.creating.set(true);
    this.planner.create({ name, destinations: [] }).subscribe({
      next: () => {
        this.creating.set(false);
        this.newName.set('');
        this.toast.show(`"${name}" created`);
      },
      // The backend rejects a duplicate name with a usable message — show it rather than a generic
      // failure, since "you already have a trip named X" is the whole point of the rule.
      error: (e) => {
        this.creating.set(false);
        this.toast.error(e?.error?.message ?? 'Could not create the trip');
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
