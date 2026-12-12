import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import RowsPerPage from "./rows-per-page";
import { Button } from "@/components/ui/button";

interface DataTablePaginationProps {
  table: any;
  meta: {
    total: number;
    skip: number;
    limit: number;
  };
}

const DataTablePagination: React.FC<DataTablePaginationProps> = ({
  table,
  meta,
}) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

// Destructure meta (tolerate a missing/partial meta so a failed request
// never makes the whole table crash).
const { total = 0, skip = 0, limit: pageSize = 10 } = meta ?? {};

// Calculate derived values
const totalPages = Math.ceil(total / pageSize);
const currentPage = Math.floor(skip / pageSize) + 1;

// Retrieve URL parameters
const urlLimit = parseInt(searchParams.get("limit") || `${pageSize}`, 10);
const urlPage = parseInt(searchParams.get("page") || "1", 10) - 1;

// Synchronize URL params with table state
useEffect(() => {
  if (urlLimit !== pageSize) {
    table.setPageSize(urlLimit);
  }

  if (urlPage !== currentPage - 1 && urlPage >= 0 && urlPage < totalPages) {
    table.setPageIndex(urlPage);
  }
}, [urlLimit, urlPage, pageSize, currentPage, totalPages, table]);

// Handle page change
const handlePageChange = (newPageIndex: number) => {
  searchParams.set("page", (newPageIndex + 1).toString());
  if (!searchParams.get("limit")) {
    searchParams.set("limit", String(pageSize));
  }
  setSearchParams(searchParams);
  table.setPageIndex(newPageIndex);
};

return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      {/* Rows per page dropdown */}
      <RowsPerPage pageSize={pageSize} table={table} />

      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {t("data-table.page")} {currentPage} / {Math.max(1, totalPages)} ({total}{" "}
          {t("data-table.items")})
        </span>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="size-8 p-0"
            onClick={() => handlePageChange(0)}
            disabled={currentPage <= 1}
            aria-label="First page"
          >
            <ChevronsLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="size-8 p-0"
            onClick={() => handlePageChange(currentPage - 2)}
            disabled={currentPage <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="size-8 p-0"
            onClick={() => handlePageChange(currentPage)}
            disabled={currentPage >= totalPages || totalPages <= 1}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="size-8 p-0"
            onClick={() => handlePageChange(totalPages - 1)}
            disabled={currentPage >= totalPages || totalPages <= 1}
            aria-label="Last page"
          >
            <ChevronsRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default DataTablePagination;
