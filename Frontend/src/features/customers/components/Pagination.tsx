import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../../../components/ui/Button.tsx';
import { formatNumber } from '../../../lib/format.ts';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, totalPages, onPageChange }: PaginationProps) {
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  return (
    <nav
      aria-label="Pagination"
      className="flex h-12 items-center justify-between gap-4 px-4 text-sm sm:px-6"
    >
      <p className="text-fg-muted tabular-nums">
        Showing <span className="font-medium text-fg">{formatNumber(first)}</span>–
        <span className="font-medium text-fg">{formatNumber(last)}</span> of{' '}
        <span className="font-medium text-fg">{formatNumber(total)}</span>
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <span className="mr-1.5 hidden text-fg-subtle tabular-nums sm:inline">
            Page {page} of {totalPages}
          </span>
          <Button
            size="xs"
            className="w-7 px-0"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden className="size-4" />
          </Button>
          <Button
            size="xs"
            className="w-7 px-0"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight aria-hidden className="size-4" />
          </Button>
        </div>
      )}
    </nav>
  );
}
