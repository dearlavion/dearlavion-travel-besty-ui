import { Directive, HostListener, Input } from '@angular/core';

export const PLACEHOLDER_IMAGE = '/placeholder-product.svg';

/**
 * Swaps in a locally-served placeholder when an image fails to load.
 *
 * <p>Product imagery is stored as absolute URLs, so a single unreachable host blanks the whole shop
 * — which is exactly what happened when picsum.photos went down and took 170 of 171 catalogue
 * images with it. Source references to that host are gone, but URLs already saved against products
 * can only be fixed in the database; until then this keeps the page readable rather than showing a
 * grid of broken-image icons.
 */
@Directive({
  selector: 'img[appImgFallback]',
  standalone: true,
})
export class ImgFallbackDirective {
  /** Override for contexts where a product placeholder would look wrong. */
  @Input() appImgFallback: string | '' = '';

  private failed = false;

  @HostListener('error', ['$event.target'])
  protected onError(target: EventTarget | null): void {
    const img = target as HTMLImageElement | null;
    if (!img) return;
    // Guard against a loop if the placeholder itself is missing — the browser would otherwise fire
    // error again for the replacement and we would keep reassigning it forever.
    if (this.failed) return;
    this.failed = true;
    img.src = this.appImgFallback || PLACEHOLDER_IMAGE;
  }
}
