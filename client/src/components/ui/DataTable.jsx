import clsx from 'clsx';

// columns: [{ header, cell: (row) => node, className }]
export default function DataTable({
  columns,
  rows,
  loading,
  emptyMessage = 'Aucun résultat.',
  onRowClick,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 text-sm">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.header}
                className={clsx(
                  'whitespace-nowrap px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500',
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {loading && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                Chargement…
              </td>
            </tr>
          )}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-gray-500">
                {emptyMessage}
              </td>
            </tr>
          )}
          {!loading &&
            rows.map((row, index) => (
              <tr
                key={row.id ?? index}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={clsx(onRowClick && 'cursor-pointer hover:bg-gray-50')}
              >
                {columns.map((column) => (
                  <td
                    key={column.header}
                    className={clsx('px-4 py-2.5 align-middle text-gray-700', column.className)}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
