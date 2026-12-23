import React, { useEffect, useMemo, useState } from "react";
import {
  CellContext,
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  PaginationState,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { Button, Pagination } from "@madie/madie-design-system/dist/react";
import { Switch, Tooltip } from "@mui/material";
import WarningIcon from "@mui/icons-material/Warning";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { ManifestExpansion } from "@madie/madie-models";
import { DraftValueSetOverrideRow } from "./DraftValueSetOverrideUtil";
import ViewExpansionDialog from "./ViewExpansionDialog";
import "../../testCaseLanding/common/TestCase.scss";
import "./DraftValueSetOverridesTable.scss";

export const NOT_IN_CQL_MESSAGE = "No longer used in measure CQL";
export const NOT_IN_CQL_TOOLTIP =
  "Valueset no longer used in measure CQL. This valueset is no longer referenced in the measure CQL. The draft override does not affect the measure and can be removed.";

export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 25, 50];

interface DraftValueSetOverridesTableMeta {
  included: Set<string>;
  canEdit: boolean;
  onToggleIncludeDraft: (identifier: string, includeDraft: boolean) => void;
  onViewExpansion: (valueSet: DraftValueSetOverrideRow) => void;
}

type DraftValueSetOverrideCellContext = CellContext<
  DraftValueSetOverrideRow,
  unknown
>;

const getTableMeta = (
  info: DraftValueSetOverrideCellContext
): DraftValueSetOverridesTableMeta =>
  info.table.options.meta as unknown as DraftValueSetOverridesTableMeta;

const ValueSetNameCell = (info: DraftValueSetOverrideCellContext) => {
  const { identifier, name, inCql } = info.row.original;
  return (
    <div className="value-set-name">
      <div className="value-set-name-text">
        <span data-testid={`value-set-name-${identifier}`}>{name}</span>
        {!inCql && (
          <Tooltip
            title={NOT_IN_CQL_TOOLTIP}
            arrow
            slotProps={{
              tooltip: {
                sx: {
                  zIndex: 99,
                  backgroundColor: "#333",
                  "& .MuiTooltip-arrow": {
                    color: "#333",
                  },
                },
              },
            }}
          >
            <button
              type="button"
              className="not-in-cql-icon"
              aria-label={NOT_IN_CQL_TOOLTIP}
              data-testid={`value-set-not-in-cql-icon-${identifier}`}
              onClick={(event) => event.preventDefault()}
            >
              <WarningIcon />
            </button>
          </Tooltip>
        )}
      </div>
      {!inCql && (
        <div
          className="not-in-cql-text"
          data-testid={`value-set-not-in-cql-text-${identifier}`}
        >
          {NOT_IN_CQL_MESSAGE}
        </div>
      )}
    </div>
  );
};

const IdentifierCell = (info: DraftValueSetOverrideCellContext) => {
  const { identifier, displayIdentifier } = info.row.original;
  return (
    <span data-testid={`value-set-identifier-${identifier}`}>
      {displayIdentifier}
    </span>
  );
};

const IncludeDraftCell = (info: DraftValueSetOverrideCellContext) => {
  const { identifier, name } = info.row.original;
  const { included, canEdit, onToggleIncludeDraft } = getTableMeta(info);
  return (
    <Switch
      checked={included.has(identifier)}
      disabled={!canEdit}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
        onToggleIncludeDraft(identifier, event.target.checked)
      }
      slotProps={{
        input: {
          "aria-label": `Include Draft for ${name}`,
          "data-testid": `include-draft-switch-${identifier}`,
        } as React.InputHTMLAttributes<HTMLInputElement>,
      }}
      data-testid={`include-draft-${identifier}`}
    />
  );
};

const ViewExpansionCell = (info: DraftValueSetOverrideCellContext) => {
  const valueSet = info.row.original;
  const { onViewExpansion } = getTableMeta(info);
  return (
    <Button
      variant="outline-filled"
      aria-label={`View expansion for ${valueSet.name}`}
      data-testid={`view-expansion-${valueSet.identifier}`}
      onClick={() => onViewExpansion(valueSet)}
      role="button"
      tabIndex={0}
    >
      View
    </Button>
  );
};

interface DraftValueSetOverridesTableProps {
  valueSets: DraftValueSetOverrideRow[];
  includedIdentifiers: string[];
  onToggleIncludeDraft: (identifier: string, includeDraft: boolean) => void;
  canEdit: boolean;
  loading?: boolean;
  manifestExpansion?: ManifestExpansion;
}

const DraftValueSetOverridesTable = ({
  valueSets,
  includedIdentifiers,
  onToggleIncludeDraft,
  canEdit,
  loading = false,
  manifestExpansion,
}: DraftValueSetOverridesTableProps) => {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [valueSetToView, setValueSetToView] =
    useState<DraftValueSetOverrideRow>(null);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const included = useMemo(
    () => new Set(includedIdentifiers ?? []),
    [includedIdentifiers]
  );

  const columns = useMemo<ColumnDef<DraftValueSetOverrideRow>[]>(
    () => [
      {
        id: "name",
        header: "Valueset Name",
        accessorFn: (row) => row.name ?? "",
        sortingFn: "alphanumeric",
        cell: ValueSetNameCell,
      },
      {
        id: "displayIdentifier",
        header: "OID/URL",
        accessorFn: (row) => row.displayIdentifier ?? "",
        sortingFn: "alphanumeric",
        cell: IdentifierCell,
      },
      {
        id: "includeDraft",
        header: "Include Draft",
        accessorFn: (row) => (included.has(row.identifier) ? 1 : 0),
        sortingFn: "basic",
        sortDescFirst: false,
        cell: IncludeDraftCell,
      },
      {
        id: "viewExpansion",
        header: "View Expansion",
        enableSorting: false,
        cell: ViewExpansionCell,
      },
    ],
    [included]
  );

  const table = useReactTable({
    data: valueSets,
    columns,
    getRowId: (row) => row.identifier,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    state: {
      sorting,
      pagination,
    },
    meta: {
      included,
      canEdit,
      onToggleIncludeDraft,
      onViewExpansion: setValueSetToView,
    } as unknown as Record<string, unknown>,
  });

  const totalItems = valueSets?.length ?? 0;
  const totalPages = Math.max(table.getPageCount(), 1);

  useEffect(() => {
    if (pagination.pageIndex > totalPages - 1) {
      setPagination((previous) => ({ ...previous, pageIndex: totalPages - 1 }));
    }
  }, [pagination.pageIndex, totalPages]);

  const visibleRows = table.getRowModel().rows;
  const offset = pagination.pageIndex * pagination.pageSize;

  const handlePageChange = (event, page) => {
    table.setPageIndex(page - 1);
  };

  const handleLimitChange = (event) => {
    table.setPageSize(Number(event.target.value));
    table.setPageIndex(0);
  };

  return (
    <div id="draft-value-set-overrides">
      <h3 className="draft-value-set-overrides-title">
        Draft Valueset Overrides
      </h3>
      <div className="mm:overflow-x-auto">
        <div className="mm:inline-block mm:min-w-full">
          <table
            data-testid="draft-value-set-overrides-table"
            className="dvso-table mm:min-w-full"
          >
            <thead className="mm:bg-slate">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        onClick={header.column.getToggleSortingHandler()}
                        className={`header-cell mm:p-3 mm:text-left mm:text-sm mm:font-bold${
                          header.column.getCanSort()
                            ? ""
                            : " header-cell-static"
                        }`}
                        aria-sort={
                          header.column.getCanSort()
                            ? (({
                                asc: "ascending",
                                desc: "descending",
                              }[header.column.getIsSorted() as string] ??
                                "none") as React.AriaAttributes["aria-sort"])
                            : undefined
                        }
                      >
                        {header.isPlaceholder ? null : !header.column.getCanSort() ? (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )
                        ) : (
                          <button
                            type="button"
                            data-testid={`sort-by-${header.id}`}
                            className="cursor-pointer select-none header-button"
                            title={
                              header.column.getNextSortingOrder() === "asc"
                                ? "Sort ascending"
                                : header.column.getNextSortingOrder() === "desc"
                                ? "Sort descending"
                                : "Clear sort"
                            }
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            <span className="arrowDisplay">
                              {{
                                asc: <KeyboardArrowUpIcon />,
                                desc: <KeyboardArrowDownIcon />,
                              }[header.column.getIsSorted() as string] ?? (
                                <UnfoldMoreIcon />
                              )}
                            </span>
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody
              className="table-body"
              style={{ padding: 20 }}
              data-testid="draft-value-set-overrides-table-body"
            >
              {visibleRows.map((row) => {
                return (
                  <tr
                    key={row.id}
                    className="dvso-tr"
                    data-testid={`draft-value-set-override-row-${row.id}`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!visibleRows.length && (
            <div
              className="tc-empty-result"
              data-testid="draft-value-set-overrides-empty"
            >
              {loading
                ? "Loading value sets..."
                : "There are no value sets referenced in the measure CQL."}
            </div>
          )}
        </div>
      </div>
      <Pagination
        totalItems={totalItems}
        visibleItems={visibleRows.length}
        limitOptions={PAGE_SIZE_OPTIONS}
        offset={offset}
        handlePageChange={handlePageChange}
        handleLimitChange={handleLimitChange}
        page={pagination.pageIndex + 1}
        limit={pagination.pageSize}
        count={totalPages}
        shape="rounded"
        hideNextButton={pagination.pageIndex + 1 >= totalPages}
        hidePrevButton={pagination.pageIndex === 0}
      />
      <ViewExpansionDialog
        open={!!valueSetToView}
        valueSet={valueSetToView}
        includeDraft={included.has(valueSetToView?.identifier)}
        manifestExpansion={manifestExpansion}
        onClose={() => setValueSetToView(null)}
      />
    </div>
  );
};

export default DraftValueSetOverridesTable;
