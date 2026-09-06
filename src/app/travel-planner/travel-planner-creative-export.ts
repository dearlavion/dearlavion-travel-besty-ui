import type { TravelPlan } from './travel-planner.service';
import { formatDate, formatTime, slugify } from './travel-planner-export';

/**
 * "Creative PDF" — a one-page scrapbook-style poster of the trip, in the same washi-tape/
 * sticky-note visual language as /travel and /planner, built entirely from data the trip already
 * has (name, destinations, dates, activities). No hotel/budget/packing-list/food sections — the
 * data model doesn't carry that (yet), and a poster that fakes empty ones would look broken.
 *
 * <p>Unlike downloadTripPdf() (travel-planner-export.ts), which draws vector shapes by hand with
 * jsPDF's rect/text primitives, this renders a real HTML/CSS template off-screen and rasterizes it
 * with html2canvas — the only practical way to get torn-tape edges, tilted cards and hand-lettered
 * type into a PDF. The trade-off: the page is one big image (crisp on screen, but the text isn't
 * selectable or searchable), and both libraries are dynamically imported so neither loads during
 * SSR/prerender or on a page that never exports.
 */

const PAGE_CSS_WIDTH = 794; // A4 at 96dpi, in CSS px — the template's layout width.
// Same soft tints the destination cards use in the editor itself (DESTINATION_TINTS in
// travel-planner-detail.component.ts) — reusing them keeps the poster's palette consistent with
// the rest of the app instead of inventing a second, more saturated one.
const NOTE_TINTS = [
  'var(--tint-blue)',
  'var(--tint-green)',
  'var(--tint-marigold)',
  'var(--tint-lavender)',
  'var(--tint-pink)',
  'var(--tint-yellow)',
  'var(--tint-violet)',
];
/** The PDF-page fill colour, painted behind every page before the poster image is placed — see
 *  the comment in downloadTripCreativePdf() for why. Keep in sync with --tint-cream. */
const PAGE_FILL_RGB: [number, number, number] = [253, 247, 238];

function destinationDateLabel(startsOn: string, endsOn?: string | null): string {
  if (endsOn && endsOn !== startsOn) return `${formatDate(startsOn)} – ${formatDate(endsOn)}`;
  return formatDate(startsOn);
}

/** Earliest start / latest end across every destination, for the header's date-range tape. */
function tripDateRange(plan: TravelPlan): string {
  const starts = plan.destinations.map((d) => d.startsOn).filter(Boolean);
  const ends = plan.destinations.map((d) => d.endsOn || d.startsOn).filter(Boolean);
  if (!starts.length) return '';
  const earliest = starts.reduce((a, b) => (a < b ? a : b));
  const latest = ends.reduce((a, b) => (a > b ? a : b));
  return earliest === latest ? formatDate(earliest) : `${formatDate(earliest)} – ${formatDate(latest)}`;
}

function tripLengthDays(plan: TravelPlan): number | null {
  const starts = plan.destinations.map((d) => d.startsOn).filter(Boolean);
  const ends = plan.destinations.map((d) => d.endsOn || d.startsOn).filter(Boolean);
  if (!starts.length) return null;
  const earliest = new Date(starts.reduce((a, b) => (a < b ? a : b)) + 'T00:00');
  const latest = new Date(ends.reduce((a, b) => (a > b ? a : b)) + 'T00:00');
  return Math.round((latest.getTime() - earliest.getTime()) / 86_400_000) + 1;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function activityRowHtml(activity: TravelPlan['destinations'][number]['activities'][number]): string {
  const time = formatTime(activity.startsAt);
  const desc = activity.description ? `<div class="cpdf-activity-desc">${escapeHtml(activity.description)}</div>` : '';
  return `
    <li class="cpdf-activity">
      ${time ? `<span class="cpdf-activity-time">${escapeHtml(time)}</span>` : ''}
      <div class="cpdf-activity-body">
        <div class="cpdf-activity-name">${escapeHtml(activity.name)}</div>
        ${desc}
      </div>
    </li>`;
}

function destinationCardHtml(destination: TravelPlan['destinations'][number], index: number): string {
  const tint = NOTE_TINTS[index % NOTE_TINTS.length];
  const activities = destination.activities?.length
    ? `<ul class="cpdf-activity-list">${destination.activities.map(activityRowHtml).join('')}</ul>`
    : `<div class="cpdf-activity-empty">Nothing planned here yet.</div>`;

  return `
    <div class="cpdf-card" style="background: ${tint}">
      <span class="cpdf-card-num">${String(index + 1).padStart(2, '0')}</span>
      <div class="cpdf-card-title">${escapeHtml(destination.name)}</div>
      <div class="cpdf-card-dates">${escapeHtml(destinationDateLabel(destination.startsOn, destination.endsOn))}</div>
      ${activities}
    </div>`;
}

function buildTemplateHtml(plan: TravelPlan): string {
  const dateRange = tripDateRange(plan);
  const days = tripLengthDays(plan);
  const destinationCount = plan.destinations.length;
  const activityCount = plan.destinations.reduce((n, d) => n + (d.activities?.length ?? 0), 0);

  const stats = [
    destinationCount ? `${destinationCount} stop${destinationCount === 1 ? '' : 's'}` : null,
    activityCount ? `${activityCount} thing${activityCount === 1 ? '' : 's'} planned` : null,
    days ? `${days} day${days === 1 ? '' : 's'}` : null,
  ].filter((s): s is string => !!s);

  const cards = plan.destinations.map((d, i) => destinationCardHtml(d, i)).join('');

  return `
    <div class="cpdf-page">
      <div class="cpdf-header">
        <div class="cpdf-title">✨ ${escapeHtml(plan.name || 'My Travel Plan')} ✨</div>
        ${dateRange ? `<div class="cpdf-tape">${escapeHtml(dateRange)}</div>` : ''}
      </div>

      ${
        stats.length
          ? `<div class="cpdf-stats">${stats.map((s) => `<div class="cpdf-stat">${escapeHtml(s)}</div>`).join('')}</div>`
          : ''
      }

      <div class="cpdf-cards">
        ${cards || `<div class="cpdf-empty">No destinations added yet — add a few, then export.</div>`}
      </div>

      <div class="cpdf-footer">Built with Travel Besty</div>
    </div>`;
}

const TEMPLATE_CSS = `
  .cpdf-page {
    width: ${PAGE_CSS_WIDTH}px;
    box-sizing: border-box;
    padding: 56px 52px 40px;
    background: var(--tint-cream, #fdf7ee);
    font-family: var(--font-body, sans-serif);
    color: var(--color-ink, #3a2e2e);
  }
  .cpdf-header { text-align: center; margin-bottom: 22px; }
  .cpdf-title {
    font-family: var(--font-heading, serif);
    font-style: italic;
    font-weight: 400;
    font-size: 32px;
    color: var(--color-ink, #3a2e2e);
    margin-bottom: 14px;
  }
  .cpdf-tape {
    display: inline-block;
    font-family: var(--font-hand, cursive);
    font-size: 19px;
    color: var(--color-ink, #3a2e2e);
    background: rgba(242, 174, 62, 0.34);
    padding: 5px 26px;
    transform: rotate(-1deg);
  }
  .cpdf-stats {
    display: flex;
    justify-content: center;
    gap: 14px;
    margin-bottom: 30px;
  }
  .cpdf-stat {
    font-family: var(--font-body, sans-serif);
    font-weight: 700;
    font-size: 12.5px;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--color-coral-deep, #c96a2e);
    background: #fff;
    border: 1.5px solid rgba(58, 46, 46, 0.1);
    border-radius: 999px;
    padding: 7px 18px;
  }
  .cpdf-cards { display: flex; flex-direction: column; gap: 26px; }
  .cpdf-card {
    position: relative;
    padding: 22px 26px 24px;
    box-shadow: 0 10px 20px -14px rgba(58, 46, 46, 0.3);
  }
  .cpdf-card-num {
    position: absolute;
    top: 16px;
    right: 20px;
    font-family: var(--font-heading, serif);
    font-style: italic;
    font-size: 15px;
    color: var(--color-coral-deep, #c96a2e);
    opacity: 0.75;
  }
  .cpdf-card-title {
    font-family: var(--font-body, sans-serif);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.01em;
    font-size: 17px;
    color: #1c1c1c;
    margin-bottom: 3px;
    padding-right: 40px;
  }
  .cpdf-card-dates {
    font-family: var(--font-hand, cursive);
    font-size: 16px;
    color: var(--color-ink-soft, #7a6b68);
    margin-bottom: 14px;
  }
  .cpdf-activity-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .cpdf-activity { display: flex; gap: 12px; align-items: baseline; }
  .cpdf-activity-time {
    flex: 0 0 auto;
    font-weight: 700;
    font-size: 12px;
    color: var(--color-coral-deep, #c96a2e);
    min-width: 64px;
  }
  .cpdf-activity-body { flex: 1 1 auto; min-width: 0; }
  .cpdf-activity-name { font-weight: 600; font-size: 13.5px; color: #232323; }
  .cpdf-activity-desc { font-size: 12px; color: #5a5a5a; margin-top: 2px; line-height: 1.4; }
  .cpdf-activity-empty { font-style: italic; font-size: 13px; color: var(--color-ink-soft, #7a6b68); }
  .cpdf-empty { text-align: center; font-style: italic; color: var(--color-ink-soft, #7a6b68); padding: 40px 0; }
  .cpdf-footer {
    text-align: center;
    margin-top: 34px;
    font-size: 11px;
    letter-spacing: 0.03em;
    color: var(--color-ink-soft, #7a6b68);
  }
`;

/** Renders the template off-screen (not display:none — html2canvas needs real layout to read)
 *  and returns the detached-once-done container, already appended to <body>. Caller removes it. */
function mountOffscreenTemplate(plan: TravelPlan): HTMLElement {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '-10000px';
  host.style.zIndex = '-1';
  host.innerHTML = `<style>${TEMPLATE_CSS}</style>${buildTemplateHtml(plan)}`;
  document.body.appendChild(host);
  return host;
}

export async function downloadTripCreativePdf(plan: TravelPlan): Promise<void> {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);

  const host = mountOffscreenTemplate(plan);
  try {
    const canvas = await html2canvas(host.querySelector('.cpdf-page') as HTMLElement, {
      scale: 2,
      backgroundColor: '#fdf7ee',
    });

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const imgWpt = pageW;
    const pxPerPt = canvas.width / imgWpt;
    const pageHeightPx = pageH * pxPerPt;

    // Long itineraries slice across multiple pages — same idea as downloadTripPdf()'s
    // page-break check, just operating on canvas pixels instead of text rows. A card can end up
    // split across a page boundary; acceptable for v1, since re-flowing per page would mean
    // re-rendering the whole template N times.
    let renderedPx = 0;
    let firstPage = true;
    while (renderedPx < canvas.height) {
      const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedPx);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceHeightPx;
      slice.getContext('2d')!.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);

      if (!firstPage) doc.addPage();
      // The template's own height rarely divides evenly into a full A4 page, so the last slice —
      // and on a single-page trip, the only slice — is shorter than the page. Painting the page
      // fill first means the gap below the poster reads as more of the same cream page rather than
      // a jarring white strip.
      doc.setFillColor(...PAGE_FILL_RGB);
      doc.rect(0, 0, pageW, pageH, 'F');
      doc.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, imgWpt, sliceHeightPx / pxPerPt);

      renderedPx += sliceHeightPx;
      firstPage = false;
    }

    doc.save(`${slugify(plan.name)}-creative.pdf`);
  } finally {
    host.remove();
  }
}
