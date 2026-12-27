import { cn } from "cn";
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface Column<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  /** Figures line up on the right. */
  numeric?: boolean;
  /** Keeps the heading for screen readers only, for a column of buttons. */
  hideHeader?: boolean;
}

interface DataTableProps<Row> {
  /** Read out by screen readers. */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
}

/** A table that becomes a list of cards on phones, so nothing hides off the side. */
export function DataTable<Row>({ caption, columns, rows, rowKey }: DataTableProps<Row>) {
  return (
    <Table className="max-sm:block">
      <caption className="sr-only">{caption}</caption>
      <TableHeader className="sticky top-0 z-[1] max-sm:sr-only [&_tr]:border-0">
        <TableRow className="hover:bg-transparent">
          {columns.map((column) => (
            <TableHead
              key={column.header}
              className={cn(
                "h-10 bg-muted px-4 text-muted-foreground text-xs first:rounded-l-full last:rounded-r-full first:pl-5 last:pr-5",
                column.numeric && "text-right",
              )}
            >
              {column.hideHeader ? <span className="sr-only">{column.header}</span> : column.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="max-sm:block">
        {rows.map((row) => (
          <TableRow
            key={rowKey(row)}
            className="relative h-17 max-sm:block max-sm:h-auto max-sm:px-5 max-sm:py-4"
          >
            {columns.map((column, index) => (
              <TableCell
                key={column.header}
                data-label={index > 0 && !column.hideHeader ? column.header : undefined}
                className={cn(
                  "px-4 sm:first:pl-5 sm:last:pr-5",
                  column.numeric && "text-right tabular-nums",
                  "max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-6 max-sm:whitespace-normal max-sm:p-0 max-sm:text-right",
                  index === 0
                    ? "max-sm:mb-1.5 max-sm:pr-10 max-sm:text-left"
                    : "max-sm:py-1 max-sm:before:shrink-0 max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]",
                  column.hideHeader && "max-sm:absolute max-sm:top-3 max-sm:right-3",
                )}
              >
                {column.cell(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
