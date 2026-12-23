import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatPaise } from '@shared/money';

export interface DayValue {
  day: string;
  paise: number;
}

const dayLabel = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const label = (day: string) => dayLabel.format(new Date(`${day}T00:00:00Z`));
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 });
const axisMoney = (paise: number) => `₹${compact.format(paise / 100)}`;

/** One measure per day. Hover or focus shows the exact figure, and the table below holds every value. */
export function DayBars({ title, data }: { title: string; data: DayValue[] }) {
  const total = data.reduce((sum, d) => sum + d.paise, 0);
  const busy = data.filter((d) => d.paise > 0);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-6">
        <span className="block text-muted">{title}</span>
        <span className="num loud mt-2 block text-figure">{formatPaise(total)}</span>
      </figcaption>
      <div className="h-52" role="img" aria-label={`${title}: ${formatPaise(total)} across ${busy.length} of ${data.length} days`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 208 }}>
          <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap={3} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="day" tickFormatter={label} tickLine={false} axisLine={{ stroke: 'var(--line)' }} tick={{ fill: 'var(--muted)', fontSize: 13 }} interval="preserveStartEnd" minTickGap={48} />
            <YAxis tickFormatter={axisMoney} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 13 }} width={46} tickCount={4} />
            <Tooltip
              cursor={{ fill: 'var(--raised)', opacity: 0.7 }}
              content={({ active, payload }) => {
                const point = active ? (payload?.[0]?.payload as DayValue | undefined) : undefined;
                return point ? (
                  <div className="rounded-control bg-ink px-4 py-2.5 text-label text-ground">
                    <span className="num block font-[650]">{formatPaise(point.paise)}</span>
                    <span>{label(point.day)}</span>
                  </div>
                ) : null;
              }}
            />
            <Bar dataKey="paise" fill="var(--accent-bar)" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-4 text-label">
        <summary className="w-fit rounded text-muted hover:text-ink">Show as a table</summary>
        {busy.length === 0 ? (
          <p className="mt-2 text-muted">No activity in this period.</p>
        ) : (
          <table className="mt-2 w-full">
            <thead className="sr-only"><tr><th>Day</th><th>Amount</th></tr></thead>
            <tbody>{busy.map((d) => <tr key={d.day}><td className="py-1 text-muted">{label(d.day)}</td><td className="num py-1 text-right">{formatPaise(d.paise)}</td></tr>)}</tbody>
          </table>
        )}
      </details>
    </figure>
  );
}
