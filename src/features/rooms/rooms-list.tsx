"use client";

import { useMemo, useState } from "react";
import type { Room, RoomStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  PageHeader,
  SearchInput,
  Skeleton,
  type Column,
} from "@/components/ui";
import { ChartLegend, HorizontalBarChart } from "@/components/charts";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { ROOM_STATUS, RoomStatusBadge } from "@/features/shared/status";
import { fa, formatNumber, trimZero } from "@/lib/format/numbers";
import { roomsApi } from "./api";

const USAGE_COLOR: Record<RoomStatus, string> = {
  free: "var(--chart-2)",
  "in-use": "var(--chart-1)",
  disabled: "var(--chart-muted)",
};

const formatHours = (minutes: number) => `${fa(trimZero(minutes / 60))} ساعت`;

export function RoomsList() {
  const [q, setQ] = useState("");
  const { data, isLoading, error, refetch } = useQuery("rooms:list", () => roomsApi.list());
  const usage = useQuery("rooms:usage", () => roomsApi.usage());
  const del = useDeleteAction({
    remove: roomsApi.remove,
    invalidate: "rooms",
    entityLabel: "اتاق",
  });

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    const term = q.trim();
    return term
      ? items.filter((room) =>
          `${room.name} ${room.usage} ${ROOM_STATUS[room.status].label}`.includes(term),
        )
      : items;
  }, [data, q]);

  const usageItems = useMemo(
    () =>
      (usage.data?.items ?? []).map((room) => ({
        id: room.roomId,
        label: room.roomName,
        value: room.minutes,
        hint: `${formatNumber(room.sessions)} جلسه`,
        color: USAGE_COLOR[room.status],
        muted: room.status === "disabled",
      })),
    [usage.data],
  );

  const totalSessions = (usage.data?.items ?? []).reduce((sum, room) => sum + room.sessions, 0);

  const columns: Column<Room>[] = [
    {
      id: "name",
      header: "نام اتاق",
      cell: (row) => <span className="font-medium text-fg">{row.name}</span>,
    },
    {
      id: "capacity",
      header: "ظرفیت",
      cell: (row) => <span className="tabular">{formatNumber(row.capacity)} نفر</span>,
    },
    {
      id: "usage",
      header: "نوع کاربری",
      cell: (row) => <span className="text-fg2">{row.usage}</span>,
    },
    { id: "status", header: "وضعیت", cell: (row) => <RoomStatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          editHref={`/rooms/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.name)}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="اتاق‌ها"
        description="اتاق‌های کلینیک، ظرفیت و وضعیت استفاده آن‌ها را مدیریت کنید."
        actions={
          <Button href="/rooms/new" icon="plus">
            افزودن اتاق
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <CardHeader
          title="استفاده از اتاق‌ها"
          description="مجموع زمان رزروشده هر اتاق بر اساس نوبت‌های ثبت‌شده"
          action={
            usage.data ? (
              <Badge tone="neutral">{formatNumber(totalSessions)} جلسه</Badge>
            ) : undefined
          }
        />
        <div className="px-5 pb-5">
          {usage.isLoading ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-8 w-full" />
              ))}
            </div>
          ) : (
            <HorizontalBarChart
              items={usageItems}
              valueFormat={formatHours}
              ariaLabel="نمودار استفاده از اتاق‌ها"
              emptyLabel="هنوز نوبتی به اتاقی اختصاص داده نشده است."
              className="sm:grid sm:grid-cols-2 sm:gap-x-8"
            />
          )}
        </div>
        <div className="border-t border-line px-5 py-3">
          <ChartLegend
            align="start"
            items={[
              { label: "آزاد", color: USAGE_COLOR.free, shape: "square" },
              { label: "در حال استفاده", color: USAGE_COLOR["in-use"], shape: "square" },
              { label: "غیرفعال", color: USAGE_COLOR.disabled, shape: "square" },
            ]}
          />
        </div>
      </Card>

      <ListCard
        title="لیست اتاق‌های کلینیک"
        description={data ? `${formatNumber(data.total)} اتاق` : undefined}
        toolbar={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="جستجوی نام، کاربری یا وضعیت…"
            className="w-[230px]"
          />
        }
      >
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          maxHeight="max-h-[640px]"
          minWidth="min-w-[720px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">اتاقی با این مشخصات پیدا نشد.</p>
          }
        />
      </ListCard>
    </>
  );
}
