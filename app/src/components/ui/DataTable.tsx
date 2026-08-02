import { ReactNode } from 'react'

interface Column {

  key: string

  title: string

}

interface DataTableProps {

  columns: Column[]

  rows: Record<string, ReactNode>[]

}

export default function DataTable({

  columns,

  rows,

}: DataTableProps) {

  return (

    <div className="overflow-hidden rounded-2xl border border-ava-border bg-ava-surface/50">

      <div className="overflow-x-auto">

        <table className="min-w-full">

          <thead className="bg-ava-surface">

            <tr>

              {columns.map((column) => (

                <th
                  key={column.key}
                  className="border-b border-ava-border px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-ava-textMuted"
                >
                  {column.title}
                </th>

              ))}

            </tr>

          </thead>

          <tbody>

            {rows.length === 0 ? (

              <tr>

                <td
                  colSpan={columns.length}
                  className="px-6 py-10 text-center text-ava-textMuted"
                >
                  Sin registros
                </td>

              </tr>

            ) : (

              rows.map((row, index) => (

                <tr
                  key={index}
                  className="border-b border-ava-border transition hover:bg-ava-surface"
                >

                  {columns.map((column) => (

                    <td
                      key={column.key}
                      className="px-6 py-4 text-sm text-ava-textSecondary"
                    >
                      {row[column.key]}
                    </td>

                  ))}

                </tr>

              ))

            )}

          </tbody>

        </table>

      </div>

    </div>

  )

}
