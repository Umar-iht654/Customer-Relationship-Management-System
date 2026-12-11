import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import type { Customer } from '../../api/types.ts';
import type { ControlProps } from '../../components/ui/fields.tsx';
import { Avatar } from '../../components/ui/Avatar.tsx';
import { cn } from '../../lib/cn.ts';
import { customerKeys, fetchCustomers } from '../customers/api.ts';
import { type PickedCustomer, toPicked } from './pickedCustomer.ts';

const SEARCH_DELAY_MS = 200;
const RESULTS = 6;

interface CustomerPickerProps extends ControlProps {
  value: PickedCustomer | null;
  onChange: (customer: PickedCustomer | null) => void;
}

/**
 * Choose a customer by typing part of their name, company, email or phone (a combobox with
 * a list of matches; arrows and Enter to pick). With nothing typed, it suggests the most
 * recently updated customers.
 */
export function CustomerPicker({ value, onChange, id, ...aria }: CustomerPickerProps) {
  const listId = useId();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  // What to focus after the next render, as picking / changing swaps the input and the chip.
  const focusNext = useRef<'change' | 'input' | null>(null);
  useEffect(() => {
    if (focusNext.current === 'change') changeButton.current?.focus();
    if (focusNext.current === 'input') input.current?.focus();
    focusNext.current = null;
  });

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const params = {
    ...(query && { q: query }),
    pageSize: RESULTS,
    sort: 'updatedAt',
    order: 'desc',
  } as const;
  const results = useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    enabled: open && !value,
    placeholderData: keepPreviousData,
  });
  const options = results.data?.data ?? [];
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const optionId = (i: number) => `${listId}-${i}`;

  const pick = (customer: Customer) => {
    focusNext.current = 'change';
    onChange(toPicked(customer));
    setOpen(false);
    setText('');
  };

  if (value) {
    return (
      <div className="flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface-subtle px-2.5 shadow-xs">
        <Avatar name={value.name} size="xs" />
        <span id={id} className="min-w-0 flex-1 truncate text-sm text-fg">
          <span className="font-medium">{value.name}</span>
          {value.company && <span className="text-fg-subtle"> · {value.company}</span>}
        </span>
        <button
          type="button"
          ref={changeButton}
          onClick={() => {
            focusNext.current = 'input';
            onChange(null);
          }}
          aria-label={`Change customer (${value.name})`}
          className="flex size-6 items-center justify-center rounded-md text-fg-subtle hover:bg-surface-muted hover:text-fg"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      </div>
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (event.key === 'ArrowDown' || event.key === 'Enter')) {
      event.preventDefault(); // Enter here means "show the list", not "submit the form"
      setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((activeIndex + 1) % Math.max(options.length, 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((activeIndex - 1 + options.length) % Math.max(options.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = options[activeIndex];
      if (chosen) pick(chosen);
    } else if (event.key === 'Escape' && open) {
      // Close the list, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-fg-subtle">
        <Search aria-hidden className="size-3.5" />
      </span>
      <input
        ref={input}
        {...aria}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options.length ? optionId(activeIndex) : undefined}
        value={text}
        placeholder="Search customers…"
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-9 w-full rounded-lg border border-line-strong bg-surface pr-3 pl-8 text-sm text-fg shadow-xs placeholder:text-fg-subtle hover:border-fg-faint focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none aria-invalid:border-danger"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Customers"
          className="animate-pop-in absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg bg-surface p-1 shadow-popover"
        >
          {options.length === 0 ? (
            <li role="presentation" className="px-2.5 py-3 text-center text-sm text-fg-muted">
              {results.isFetching ? 'Searching…' : 'No customers found'}
            </li>
          ) : (
            options.map((customer, index) => {
              const name = `${customer.firstName} ${customer.lastName}`;
              return (
                <li
                  key={customer.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  // mousedown, not click: it fires before the input's blur closes the list.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(customer);
                  }}
                  onMouseMove={() => setActive(index)}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm',
                    index === activeIndex && 'bg-surface-muted',
                  )}
                >
                  <Avatar name={name} size="xs" />
                  <span className="truncate font-medium text-fg">{name}</span>
                  {customer.company && (
                    <span className="truncate text-xs text-fg-subtle">{customer.company}</span>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
