import {
  Pagination,
  TableBody,
  SearchInput,
  TableHeader,
  ViewOptions,
  ClassSelector,
  LessonSelector,
  SelectedRowCount,
  DatePickerWithRange,
} from "@/components/ui/data-table";
import AddBtn from "../add-btn";
import useDataTableFeatures from "./features";
import { Table } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTablePropsI } from "@/interfaces/data-table";
import { PaginationLoading, TableLoading } from "./loading";

function DataTable<TData, TValue>({
  data,
  columns,
  loading = false,
}: DataTablePropsI<TData, TValue>) {
  const { table } = useDataTableFeatures<TData, TValue>({
    columns,
    data: data?.data || [],
  });

  return (
    <div className='w-full min-w-0'>
      <div className='flex flex-wrap items-center justify-between gap-3 py-4'>
        <SearchInput table={table} loading={loading} disabled={false} />
        <div className='flex items-center gap-2 md:gap-3'>
          <DatePickerWithRange loading={loading} />
          <ClassSelector loading={loading} />
          <LessonSelector loading={loading} />
          {/* <StatusSelector loading={loading} /> */}
          {loading ? (
            <Skeleton className='w-20 h-8' />
          ) : (
            <ViewOptions table={table} />
          )}
          {/* {canModify && <AddBtn loading={loading} />} */}
        <AddBtn />
        </div>

      </div>

      <div className='relative w-full min-w-0'>
        {loading ? (
          <TableLoading columns={columns.length} />
        ) : (
          <Table className='min-w-[880px]'>
            <TableHeader table={table} />
            <TableBody table={table} columns={columns} />
          </Table>
        )}
      </div>

      {loading ? (
        <PaginationLoading />
      ) : (
        <div className='flex items-center justify-between'>
          <SelectedRowCount table={table} />
          <Pagination table={table} meta={data?.meta} />
        </div>
      )}
    </div>
  );
}

export default DataTable;
