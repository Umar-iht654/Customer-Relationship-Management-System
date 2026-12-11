import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Input, Select } from '../../../components/ui/fields.tsx';
import { isSource, isStatus, SOURCE_LABELS, SOURCES, STATUS_LABELS, STATUSES } from '../labels.ts';
import { type CustomerFilters, SORT_OPTIONS, type SortKey } from '../useCustomerFilters.ts';

const SEARCH_DELAY_MS = 300;

interface CustomerToolbarProps {
  filters: CustomerFilters;
  onChange: (changes: Partial<CustomerFilters>) => void;
}

/** Search, filters and sort, in one row above the list they scope. */
export function CustomerToolbar({ filters, onChange }: CustomerToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 lg:flex-row lg:items-center">
      <SearchField
        value={filters.q}
        onSearch={(q) => onChange({ q })}
        label={filters.view === 'trash' ? 'Search the trash' : 'Search customers'}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
        <Select
          aria-label="Pipeline stage"
          value={filters.status ?? ''}
          onChange={(e) => onChange({ status: isStatus(e.target.value) ? e.target.value : null })}
          className="lg:w-44"
        >
          <option value="">All stages</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Source"
          value={filters.source ?? ''}
          onChange={(e) => onChange({ source: isSource(e.target.value) ? e.target.value : null })}
          className="lg:w-40"
        >
          <option value="">All sources</option>
          {SOURCES.map((source) => (
            <option key={source} value={source}>
              {SOURCE_LABELS[source]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort by"
          value={filters.sort}
          onChange={(e) => onChange({ sort: e.target.value as SortKey })}
          className="lg:w-44"
        >
          {Object.entries(SORT_OPTIONS).map(([key, option]) => (
            <option key={key} value={key}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}

/** Search box that updates the list once typing pauses. */
function SearchField({
  value,
  onSearch,
  label,
}: {
  value: string;
  onSearch: (q: string) => void;
  label: string;
}) {
  const [text, setText] = useState(value);

  // Follow outside changes (e.g. "Clear filters", back button).
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  // The latest callback, without restarting the timer when the parent re-renders.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onSearchRef.current(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder="Search name, company, email or phone…"
      value={text}
      onChange={(e) => setText(e.target.value)}
      icon={<Search aria-hidden className="size-4" />}
      className="flex-1"
    />
  );
}
