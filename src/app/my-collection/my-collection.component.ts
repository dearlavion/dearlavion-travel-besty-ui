import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PaginationComponent } from '../common/pagination/pagination.component';
import { ToastService } from '../common/toast/toast.service';
import { SavedKit, SavedKitsService } from '../my-kit/saved-kits.service';
import { TripNamePopupComponent } from '../travel-planner/trip-name-popup/trip-name-popup.component';

const PAGE_SIZE = 10;

// Dedicated browsing/management page for kits saved via /my-kit's "Save kit" action — reuses the
// existing SavedKitsService as-is, this component is purely a UI over it.
@Component({
  selector: 'app-my-collection',
  standalone: true,
  imports: [FormsModule, RouterLink, PaginationComponent, TripNamePopupComponent],
  templateUrl: './my-collection.component.html',
  styleUrl: './my-collection.component.css',
})
export class MyCollectionComponent {
  private readonly savedKitsService = inject(SavedKitsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly kits = this.savedKitsService.kits;
  protected readonly confirmingDeleteId = signal<string | null>(null);

  // ── Search + paging ──────────────────────────────────────────────────────────────────────────
  // Client-side, like the trips list: the collection is already loaded, so filtering here avoids a
  // request per keystroke.
  protected readonly search = signal('');
  protected readonly page = signal(0); // 0-indexed

  /** Matches the kit name and the labels of what's in it, so "sunscreen" finds the kit holding it. */
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) return this.kits();
    return this.kits().filter(
      (saved) =>
        saved.name.toLowerCase().includes(term) ||
        (saved.kit?.items ?? []).some((item) => item.label.toLowerCase().includes(term)),
    );
  });

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  /** Clamped, so deleting the last kit on the final page doesn't strand the view past the end. */
  protected readonly currentPage = computed(() => Math.min(this.page(), this.totalPages() - 1));
  protected readonly pagedKits = computed(() => {
    const start = this.currentPage() * PAGE_SIZE;
    return this.filtered().slice(start, start + PAGE_SIZE);
  });

  protected setSearch(term: string): void {
    this.search.set(term);
    this.page.set(0);
  }

  protected goToPage(page: number): void {
    this.page.set(Math.max(0, Math.min(page, this.totalPages() - 1)));
  }

  // Building a kit by hand, as opposed to saving one the quiz produced.
  protected readonly naming = signal(false);
  protected readonly creating = signal(false);
  protected readonly createError = signal<string | null>(null);

  protected startNaming(): void {
    this.createError.set(null);
    this.naming.set(true);
  }

  protected cancelNaming(): void {
    this.naming.set(false);
    this.createError.set(null);
  }

  /** Creates an empty kit and opens the editor — naming it is only the first step of building it. */
  protected createKit(name: string): void {
    if (this.creating()) return;
    this.creating.set(true);
    this.savedKitsService.createKit(name, { items: [], summary: '' }).subscribe({
      next: (created) => {
        this.creating.set(false);
        this.naming.set(false);
        this.router.navigate(['/planner/kits', created.id]);
      },
      error: (e) => {
        this.creating.set(false);
        this.createError.set(e?.error?.message ?? 'Could not create the kit');
      },
    });
  }

  protected editKit(saved: SavedKit): void {
    this.router.navigate(['/planner/kits', saved.id]);
  }

  protected savedDateLabel(saved: SavedKit): string {
    return new Date(saved.savedAt).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  protected loadKit(saved: SavedKit): void {
    // /my-kit/:savedId resolves straight from SavedKitsService — stable and refresh-safe, so no
    // need to also stash it in TravelKitService (that's only for the quiz's identity-less flow).
    this.router.navigateByUrl(`/my-kit/${saved.id}`);
  }

  protected requestDelete(id: string): void {
    this.confirmingDeleteId.set(id);
  }

  protected cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmDelete(id: string): void {
    this.savedKitsService.delete(id);
    this.confirmingDeleteId.set(null);
  }
}
