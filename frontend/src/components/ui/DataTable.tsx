'use client';
import { TableSkeleton } from './Skeleton';
import { EmptyState } from './EmptyState';

interface Column<T> {
  key: string;
  header: string;
  render: (item: T) => React.ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string | number;
  loading?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
}

export function DataTable<T>({ columns, data, keyExtractor, loading, emptyState, className = '' }: TableProps<T>) {
  if (loading) return <TableSkeleton rows={5} cols={columns.length} />;

  if (data.length === 0) {
    return emptyState ? <>{emptyState}</> : null;
  }

  return (
    <div className={`table-container ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {columns.map(col => (
              <th key={col.key} className={col.hideOnMobile ? 'hidden sm:table-cell' : ''}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map(item => (
            <tr key={keyExtractor(item)}>
              {columns.map(col => (
                <td key={col.key} className={`${col.className ?? ''} ${col.hideOnMobile ? 'hidden sm:table-cell' : ''}`}>
                  {col.render(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
