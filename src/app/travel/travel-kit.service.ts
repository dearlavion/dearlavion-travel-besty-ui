import { Injectable, signal } from '@angular/core';
import { KitItem } from './kit-recommendation';

/** One survey question and what the shopper answered, ready to render. */
export interface KitAnswerSummary {
  label: string;
  value: string;
}

export interface BuiltKit {
  items: KitItem[];
  summary: string;
  // What the shopper actually answered, in the survey's own order — /my-kit shows it so the kit's
  // contents can be read against the trip they describe. Resolved to display labels here (duration
  // as "A short trip", not the `short` code) because the survey owns that mapping, not /my-kit.
  answers?: KitAnswerSummary[];
  // Set when a kit comes from a pre-built source (e.g. a homepage "Popular kits" card) so
  // /my-kit can show that kit's own name instead of the generic quiz-flow title.
  title?: string;
  // Human-readable destination(s) (e.g. "Beach" or "Beach and Mountains") — undefined when the
  // quiz answered "All"/unrestricted. Used for "Email my kit"'s subject line.
  destination?: string;
}

const STORAGE_KEY = 'travelbesty.currentKit';

// SSR prerenders routes and Node has no sessionStorage — every read/write goes through these,
// matching SavedKitsService's own guarded helpers.
function loadStoredKit(): BuiltKit | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BuiltKit;
  } catch {
    // A kit written by an older shape shouldn't strand the shopper on a broken page.
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

/**
 * Holds the most recently built kit so /my-kit can read it after the quiz's reveal step navigates
 * there.
 *
 * <p>Mirrored into sessionStorage because the kit has to survive a full page load. Logging in does
 * exactly that — LoginComponent finishes with ToastService.showAndReload(), which sets
 * window.location.href — so a guest who built a kit and clicked "Log in to save" came back to an
 * empty /my-kit with the kit gone, the one thing they were trying to keep. An accidental refresh
 * mid-flow lost it the same way.
 *
 * <p>sessionStorage rather than localStorage on purpose: this is in-flight work, scoped to the tab
 * it was built in. A kit from last week reappearing in a new tab would be worse than losing it.
 * Closing the tab still discards it, which is why /my-kit keeps warning that an unsaved kit isn't
 * on the shopper's account.
 */
@Injectable({ providedIn: 'root' })
export class TravelKitService {
  readonly currentKit = signal<BuiltKit | null>(loadStoredKit());

  setKit(kit: BuiltKit): void {
    this.currentKit.set(kit);
    this.persist(kit);
  }

  /** Drops the in-flight kit — for starting over without a stale one lingering for the session. */
  clear(): void {
    this.currentKit.set(null);
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(STORAGE_KEY);
  }

  private persist(kit: BuiltKit): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(kit));
    } catch {
      // Quota or private-mode failure: the kit still works for this page, it just won't survive a
      // reload. Better than breaking the reveal step over storage.
    }
  }
}
