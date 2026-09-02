import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ToastService } from '../../common/toast/toast.service';
import { SavedKitsService } from '../../my-kit/saved-kits.service';
import { ProductItemService, ProductItemView } from '../../shop/product-item.service';
import { KitItem, KitProduct, kitItemProducts } from '../../travel/kit-recommendation';

const ITEM_TINTS = [
  'var(--tint-blue)',
  'var(--tint-green)',
  'var(--tint-marigold)',
  'var(--tint-lavender)',
  'var(--tint-pink)',
  'var(--tint-yellow)',
  'var(--tint-violet)',
];

/**
 * Builds a kit by hand: named items, each holding the product items chosen under it.
 *
 * <p>Deliberately shaped like TravelPlannerDetailComponent — read-only on open, Edit to change,
 * Cancel restores the last saved state, one Save writes the whole list. The two live in the same
 * section and should not behave differently.
 *
 * <p>The picker searches product <em>items</em> rather than products, because a kit line is only
 * useful if it names the exact SKU to buy — "50ml", "Small" — which a product on its own doesn't.
 */
@Component({
  selector: 'app-kit-editor',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './kit-editor.component.html',
  styleUrl: './kit-editor.component.css',
})
export class KitEditorComponent {
  private readonly savedKits = inject(SavedKitsService);
  private readonly productItems = inject(ProductItemService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly paramMap = toSignal(this.route.paramMap);
  protected readonly kitId = computed(() => this.paramMap()?.get('id') ?? '');

  protected readonly name = signal('');
  protected readonly items = signal<KitItem[]>([]);
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly confirmingDelete = signal(false);

  /** Which item's picker is open, by index — only one at a time. */
  protected readonly pickerFor = signal<number | null>(null);
  protected readonly pickerSearch = signal('');

  private pristine: { name: string; items: KitItem[] } | null = null;

  protected readonly loaded = this.savedKits.loaded;
  protected readonly kit = computed(() => this.savedKits.kits().find((k) => k.id === this.kitId()));
  protected readonly notFound = computed(() => this.loaded() && !this.kit());

  private seeded = false;

  constructor() {
    this.productItems.ensureCatalogLoaded();
    // The kit list loads asynchronously, so seed the drafts when it arrives — once only, and never
    // while editing, so a late refresh of the store can't wipe work in progress. Same guard
    // KitSettingsTableComponent uses for its own drafts.
    effect(() => {
      const kit = this.kit();
      if (this.seeded || this.editing() || !kit) return;
      this.seeded = true;
      const items = structuredClone(kit.kit?.items ?? []);
      this.name.set(kit.name);
      this.items.set(items);
      this.pristine = { name: kit.name, items: structuredClone(items) };
      // Nothing to read yet, so skip the read-only view entirely. This is what a kit looks like
      // straight after it's created — keyed on being empty rather than on a "just created" flag,
      // so it also holds if the user comes back to one they never filled in.
      if (items.length === 0) this.editing.set(true);
    });
  }

  // ── Items ────────────────────────────────────────────────────────────────────────────────────

  protected tintFor(index: number): string {
    return ITEM_TINTS[index % ITEM_TINTS.length];
  }

  protected productsOf(item: KitItem): KitProduct[] {
    return kitItemProducts(item);
  }

  protected viewFor(product: KitProduct): ProductItemView | undefined {
    return product.productItemId
      ? this.productItems.getById(product.productItemId)
      : this.productItems.getDefault(product.productId);
  }

  protected addItem(): void {
    this.items.update((list) => [...list, { label: '', products: [] }]);
  }

  protected removeItem(index: number): void {
    this.items.update((list) => list.filter((_, i) => i !== index));
    this.pickerFor.set(null);
  }

  protected renameItem(index: number, label: string): void {
    this.items.update((list) => list.map((item, i) => (i === index ? { ...item, label } : item)));
  }

  protected removeProduct(itemIndex: number, productIndex: number): void {
    this.items.update((list) =>
      list.map((item, i) =>
        i === itemIndex ? { ...item, products: this.productsOf(item).filter((_, p) => p !== productIndex) } : item,
      ),
    );
  }

  // ── Product-item picker ──────────────────────────────────────────────────────────────────────

  protected togglePicker(index: number): void {
    this.pickerFor.set(this.pickerFor() === index ? null : index);
    this.pickerSearch.set('');
  }

  protected readonly pickerResults = computed<ProductItemView[]>(() => {
    const index = this.pickerFor();
    if (index === null) return [];
    const already = new Set(this.productsOf(this.items()[index] ?? { label: '' }).map((p) => p.productItemId));
    const term = this.pickerSearch().trim().toLowerCase();
    const all = this.productItems.views().filter((v) => !already.has(v.id));
    const matched = term
      ? all.filter((v) => `${v.name} ${v.brand ?? ''} ${v.category ?? ''}`.toLowerCase().includes(term))
      : all;
    return matched.slice(0, 20);
  });

  /**
   * Closes the picker on any click outside it. The search field, the results and the toggle button
   * all sit inside `.picker-zone`, so choosing a product or typing never closes it — only clicking
   * away does. Same approach ShopComponent uses for its filter dropdowns.
   */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.pickerFor() === null) return;
    if (!(event.target as HTMLElement).closest('.picker-zone')) this.pickerFor.set(null);
  }

  protected addProduct(itemIndex: number, view: ProductItemView): void {
    this.items.update((list) =>
      list.map((item, i) =>
        i === itemIndex
          ? { ...item, products: [...this.productsOf(item), { productId: view.productId, productItemId: view.id }] }
          : item,
      ),
    );
    this.pickerSearch.set('');
  }

  // ── Modes and saving ─────────────────────────────────────────────────────────────────────────

  protected startEditing(): void {
    this.editing.set(true);
  }

  protected cancelEditing(): void {
    if (this.pristine) {
      this.name.set(this.pristine.name);
      this.items.set(structuredClone(this.pristine.items));
    }
    this.editing.set(false);
    this.pickerFor.set(null);
  }

  protected readonly validationError = computed<string | null>(() => {
    if (!this.name().trim()) return 'Your kit needs a name.';
    return this.items().some((item) => !item.label.trim()) ? 'Every item needs a name.' : null;
  });

  protected save(): void {
    if (this.saving()) return;
    const error = this.validationError();
    if (error) {
      this.toast.error(error);
      return;
    }
    this.saving.set(true);
    this.savedKits.saveKit(this.kitId(), this.name().trim(), this.items()).subscribe({
      next: () => {
        this.saving.set(false);
        this.pristine = { name: this.name().trim(), items: structuredClone(this.items()) };
        this.editing.set(false);
        this.pickerFor.set(null);
        this.toast.show('Kit saved');
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Could not save the kit');
      },
    });
  }

  protected deleteKit(): void {
    this.savedKits.delete(this.kitId());
    this.toast.show('Kit deleted');
    this.router.navigate(['/planner/kits']);
  }

  protected browseKits(): void {
    this.router.navigate(['/planner/kits']);
  }
}
