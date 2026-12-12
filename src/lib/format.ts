// Money and date helpers. Dates are plain 'YYYY-MM-DD' strings in local time.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function rupiah(n: number): string {
  const digits = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp ${digits}`;
}

/** "560.000" / "560000" / "Rp 560.000" -> 560000. Returns NaN when there are no digits. */
export function parseAmount(s: string): number {
  const digits = s.replace(/\D/g, '');
  return digits ? Number(digits) : NaN;
}

export function toISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayISO = () => toISO(new Date());

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** First day of the month `n` months away from the month of `iso`. */
export function shiftMonth(iso: string, n: number): string {
  const d = fromISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

export function monthRange(iso: string): { start: string; end: string } {
  const d = fromISO(iso);
  return { start: toISO(new Date(d.getFullYear(), d.getMonth(), 1)), end: toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
}

export function formatDate(iso: string): string {
  const d = fromISO(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthLabel(iso: string): string {
  const d = fromISO(iso);
  return `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

export function relativeDate(iso: string, today = todayISO()): string {
  if (iso === today) return 'Hari ini';
  if (iso === addDays(today, -1)) return 'Kemarin';
  return formatDate(iso);
}

/** Expense as a share of income, capped at 1. null when there is no income to compare with. */
export function costShare(income: number, expense: number): number | null {
  if (income <= 0) return expense > 0 ? 1 : null;
  return Math.min(1, expense / income);
}

/** Splits rows already sorted by date into one section per date, titled "Hari ini", "Kemarin" or the date. */
export function groupByDate<T extends { tx_date: string }>(rows: T[], today = todayISO()): { title: string; data: T[] }[] {
  const out: { title: string; data: T[] }[] = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.data[0].tx_date === r.tx_date) last.data.push(r);
    else out.push({ title: relativeDate(r.tx_date, today), data: [r] });
  }
  return out;
}
