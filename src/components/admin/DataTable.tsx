import { Search } from 'lucide-react';
import { useDeferredValue, useState, type ReactNode } from 'react';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/States';
import { cn } from '@/lib/cn';
import { plural } from '@/lib/format';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'right';
  /** The header is read by screen readers only, for example above a column of buttons. */
  quiet?: boolean;
}

interface Props<T> {
  caption: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** What one row is called, such as "goal". */
  noun: string;
  /** Text that the search box looks through. */
  searchText?: (row: T) => string;
  filters?: ReactNode;
  empty?: string;
}

const PAGE_SIZE = 12;

/** A searchable, paged table. On phones each row becomes a block with its column names beside the values. */
export function DataTable<T>({ caption, rows, columns, rowKey, noun, searchText, filters, empty }: Props<T>) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search.trim().toLowerCase());
  const found = q && searchText ? rows.filter((r) => searchText(r).toLowerCase().includes(q)) : rows;
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = found.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div>
      {(searchText || filters) && (
        <div className="mb-6 flex flex-wrap items-center gap-4">
          {filters}
          {searchText && (
            <label className="relative block w-full sm:ml-auto sm:w-72">
              <span className="sr-only">Search {caption.toLowerCase()}</span>
              <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input type="search" placeholder="Search" maxLength={80} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="control pl-12" />
            </label>
          )}
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState object="target" title={q ? `Nothing matches “${search.trim()}”` : `No ${noun}s here`}>{q ? 'Check the spelling, or clear the search.' : (empty ?? 'There is nothing to show yet.')}</EmptyState>
      ) : (
        <div className="overflow-x-auto border-y border-line">
          <table className="block w-full text-left text-label md:table">
            <caption className="sr-only">{caption}</caption>
            <thead className="hidden md:table-header-group">
              <tr>
                {columns.map((c) => (
                  <th key={c.header} scope="col" className={cn('whitespace-nowrap border-b border-line py-3.5 pr-6 font-[650] text-muted last:pr-0', c.align === 'right' && 'text-right')}>{c.quiet ? <span className="sr-only">{c.header}</span> : c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="block divide-y divide-line md:table-row-group">
              {shown.map((row) => (
                <tr key={rowKey(row)} className="block py-4 md:table-row md:p-0">
                  {columns.map((c, i) => (
                    <td key={c.header} className={cn('flex items-center justify-between gap-6 py-1 md:table-cell md:py-4 md:pr-6 md:align-middle md:last:pr-0', c.align === 'right' ? 'num md:whitespace-nowrap md:text-right' : c.quiet ? 'md:text-right' : 'md:text-left', i > 0 && 'max-md:text-right')}>
                      {i > 0 && !c.quiet && <span className="shrink-0 text-muted md:hidden">{c.header}</span>}
                      <span className={cn('min-w-0 md:contents', c.quiet && 'ml-auto')}>{c.cell(row)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-muted">
        <span aria-live="polite">{plural(found.length, noun)}</span>
        {pages > 1 && (
          <span className="flex items-center gap-3">
            <Button size="sm" variant="secondary" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</Button>
            <span className="num">{current} of {pages}</span>
            <Button size="sm" variant="secondary" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</Button>
          </span>
        )}
      </div>
    </div>
  );
}

/** Two lines in one cell: what it is, and a detail under it. */
export const Stacked = ({ title, detail }: { title: ReactNode; detail?: ReactNode }) => (
  <span className="block min-w-0"><span className="block text-body font-[650]">{title}</span>{detail && <span className="block text-label text-muted [overflow-wrap:anywhere]">{detail}</span>}</span>
);
