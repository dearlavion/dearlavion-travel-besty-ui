import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

/**
 * Asks for a trip name before creating one. Modelled on KitNamePopupComponent — same backdrop, card
 * and float-in, so naming a trip feels like naming a kit rather than like a different app.
 *
 * <p>A modal rather than an inline field because the name is the one thing that must be unique, and
 * a create that fails on a duplicate needs somewhere to say so without shifting the page under the
 * user.
 */
@Component({
  selector: 'app-trip-name-popup',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './trip-name-popup.component.html',
  styleUrl: './trip-name-popup.component.css',
})
export class TripNamePopupComponent {
  /** Shown under the field — used for the backend's duplicate-name message. */
  @Input() error: string | null = null;
  @Input() saving = false;

  @Output() confirmed = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  protected readonly name = signal('');

  protected onBackdropClick(event: MouseEvent): void {
    // Only a click on the backdrop itself, so a drag that ends outside the card doesn't discard it.
    if (event.target === event.currentTarget && !this.saving) this.cancelled.emit();
  }

  protected confirm(): void {
    const name = this.name().trim();
    if (name && !this.saving) this.confirmed.emit(name);
  }
}
