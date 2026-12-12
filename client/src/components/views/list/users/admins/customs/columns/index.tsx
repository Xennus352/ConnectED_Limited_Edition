import { formatBirthday } from "@/utils/date-format";
import { useTranslation } from "react-i18next";

import {
  UserInfo,
  ActiveStatus,
  CopyableText,
  ColumnHeader,
  RowSelection,
  RowUserActions,
  RowSelectionHeader,
} from "@/components/ui/data-table";
import { IAdmin } from "@/interfaces/user";
import { ColumnDef } from "@tanstack/react-table";

export const useColumns = () => {
  const { t } = useTranslation();

  const columns: ColumnDef<IAdmin>[] = [
    {
      id: "select",
      header: ({ table }) => <RowSelectionHeader table={table} />,
      cell: ({ row }) => <RowSelection row={row} />,
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "fullName",
      header: ({ column }) => <ColumnHeader column={column} title='fullName' />,
      cell: ({ row }) => <UserInfo row={row} accessorKey='fullName' />,
    },
    {
      accessorKey: "isActive",
      header: ({ column }) => <ColumnHeader column={column} title='isActive' />,
      cell: ({ row }) => <ActiveStatus row={row} />,
    },
    {
      accessorKey: "role",
      header: ({ column }) => (
        <ColumnHeader column={column} title='role' />
      ),
      cell: ({ row }) => {
        const rawRole = String(row.original.role || "admin");
        const fallback = rawRole
          .toLowerCase()
          .replace(/[-_]/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return (
          <span className="inline-flex items-center rounded-full border border-[hsl(var(--accent-primary)/0.28)] bg-[hsl(var(--accent-primary)/0.1)] px-2.5 py-0.5 text-xs font-semibold text-primary">
            {t(`role.${rawRole.toLowerCase()}`, fallback)}
          </span>
        );
      },
    },
    {
      accessorKey: "phoneNumber",
      header: ({ column }) => (
        <ColumnHeader column={column} title='phoneNumber' />
      ),
      cell: ({ row }) => <CopyableText row={row} accessorKey='phoneNumber' />,
    },
    {
      accessorKey: "gender",
      header: ({ column }) => <ColumnHeader column={column} title='gender' />,
      cell: ({ row }) => t(`data-table.${row.original.gender}`),
    },
    {
      accessorKey: "birthday",
      header: ({ column }) => <ColumnHeader column={column} title='birthday' />,
      cell: ({ row }) =>
        formatBirthday(row.original.birthday),
    },
    {
      accessorKey: "address",
      header: ({ column }) => <ColumnHeader column={column} title='address' />,
      cell: ({ row }) => <CopyableText row={row} accessorKey='address' />,
    },
    {
      accessorKey: "actions",
      header: () => (
        <div className='text-right'>{t("data-table.columns.actions")}</div>
      ),
      cell: ({ row }) => <RowUserActions row={row} />,
    },
  ];

  return {
    columns,
  };
};

export default useColumns;
