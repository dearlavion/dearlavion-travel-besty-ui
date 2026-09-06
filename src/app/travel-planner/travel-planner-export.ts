import { TravelPlan } from './travel-planner.service';

/** One flattened row — a destination and, if it has any, one of its activities. */
interface TripRow {
  destination: string;
  dates: string;
  activity: string;
  /** Raw ISO, kept unformatted so each export can present it its own way. */
  startsAt: string;
  endsAt: string;
  notes: string;
}

/** Excel gets start and end in their own columns so they can be sorted and filtered. */
const CSV_HEADERS = ['DESTINATION', 'DATES', 'ACTIVITY', 'START', 'END', 'NOTES'];
/** The PDF keeps them combined — it's read, not sorted, and one column wastes less width. */
const PDF_HEADERS = ['DESTINATION', 'DATES', 'ACTIVITY', 'WHEN', 'NOTES'];

/** --tint-green (#EBF2E4), the same header tint the app uses elsewhere. */
const HEADER_FILL: [number, number, number] = [235, 242, 228];

/** Shared with travel-planner-creative-export.ts — same "Mar 4, 2026" shape everywhere a date
 *  is shown standalone (not paired with a time). */
export function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso.length === 10 ? `${iso}T00:00` : iso);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTime(iso?: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function activityWhen(startsAt?: string | null, endsAt?: string | null): string {
  if (!startsAt) return '';
  const start = `${formatDate(startsAt)}, ${formatTime(startsAt)}`;
  if (!endsAt) return start;
  const sameDay = startsAt.slice(0, 10) === endsAt.slice(0, 10);
  return sameDay ? `${start} – ${formatTime(endsAt)}` : `${start} – ${formatDate(endsAt)}, ${formatTime(endsAt)}`;
}

/**
 * Flattens the trip into table rows. A destination with several activities repeats across rows with
 * the destination cell left blank after the first, which is how the itinerary was written by hand in
 * the first place — one line per thing, grouped under its place.
 */
export function toRows(plan: TravelPlan): TripRow[] {
  const rows: TripRow[] = [];
  for (const destination of plan.destinations ?? []) {
    const dates =
      destination.endsOn && destination.endsOn !== destination.startsOn
        ? `${formatDate(destination.startsOn)} – ${formatDate(destination.endsOn)}`
        : formatDate(destination.startsOn);

    if (!destination.activities?.length) {
      rows.push({ destination: destination.name, dates, activity: '', startsAt: '', endsAt: '', notes: '' });
      continue;
    }
    destination.activities.forEach((activity, i) => {
      rows.push({
        destination: i === 0 ? destination.name : '',
        dates: i === 0 ? dates : '',
        activity: activity.name,
        startsAt: activity.startsAt ?? '',
        endsAt: activity.endsAt ?? '',
        notes: activity.description ?? '',
      });
    });
  }
  return rows;
}

export function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'trip';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * CSV, which Excel opens natively — chosen over a real .xlsx so the app doesn't take on SheetJS
 * (~1MB) for one button. The BOM is what makes Excel read it as UTF-8; without it, accented place
 * names and the en dash in a date range render as mojibake.
 */
export function downloadTripCsv(plan: TravelPlan): void {
  const escape = (value: string) => `"${(value ?? '').replace(/"/g, '""')}"`;
  // "2026-09-09 13:00" is what Excel recognises as a real date-time, so Start and End sort and
  // filter as dates rather than as text. Prose like "Sept 9, 1:00 PM" would sort alphabetically.
  const cell = (iso: string) => (iso ? iso.slice(0, 16).replace('T', ' ') : '');
  const lines = [
    CSV_HEADERS.map(escape).join(','),
    ...toRows(plan).map((r) =>
      [r.destination, r.dates, r.activity, cell(r.startsAt), cell(r.endsAt), r.notes].map(escape).join(','),
    ),
  ];
  triggerDownload(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    `${slugify(plan.name)}.csv`);
}

/**
 * A real table in the PDF, drawn by hand: jspdf-autotable isn't a dependency here, and the layout
 * needed is a fixed five-column grid rather than anything that warrants one.
 *
 * <p>jsPDF is imported dynamically so it never loads during SSR/prerender — same reason
 * kit-export.ts does it.
 */
export async function downloadTripPdf(plan: TravelPlan): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const widths = [150, 130, 150, 160, 165];
  const rows = toRows(plan);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(45, 62, 134);
  doc.text(plan.name || 'Trip', margin, margin + 6);

  let y = margin + 34;

  const drawHeader = () => {
    doc.setFillColor(...HEADER_FILL);
    doc.rect(margin, y - 13, widths.reduce((a, b) => a + b, 0), 22, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(22, 32, 46);
    let x = margin;
    PDF_HEADERS.forEach((header, i) => {
      doc.text(header, x + 6, y + 2);
      x += widths[i];
    });
    y += 22;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  for (const row of rows) {
    const cells = [
      row.destination,
      row.dates,
      row.activity,
      activityWhen(row.startsAt, row.endsAt),
      row.notes,
    ];
    // Wrap first so the row's height is known before deciding whether it fits on this page.
    const wrapped = cells.map((cell, i) => doc.splitTextToSize(cell || '', widths[i] - 12));
    const height = Math.max(...wrapped.map((lines) => lines.length)) * 12 + 8;

    if (y + height > pageH - margin) {
      doc.addPage();
      y = margin;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
    }

    // A new destination starts a visible group; continuation rows stay open so the grouping reads.
    if (row.destination) {
      doc.setDrawColor(210);
      doc.line(margin, y - 13, margin + widths.reduce((a, b) => a + b, 0), y - 13);
    }

    let x = margin;
    wrapped.forEach((lines, i) => {
      doc.setTextColor(i === 0 ? 22 : 90, i === 0 ? 32 : 100, i === 0 ? 46 : 115);
      doc.text(lines, x + 6, y);
      x += widths[i];
    });
    y += height;
  }

  doc.setFontSize(8);
  doc.setTextColor(160);
  doc.text('Built with Travel Besty', margin, pageH - 18);

  doc.save(`${slugify(plan.name)}.pdf`);
}
