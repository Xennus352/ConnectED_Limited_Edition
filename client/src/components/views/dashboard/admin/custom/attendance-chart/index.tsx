import React from "react";
import { useTranslation } from "react-i18next";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import DropDown from "../dropdown";
import CardTitle from "../card-title";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import useAttendanceChartFeatures from "./features";
import { Skeleton } from "@/components/ui/skeleton";

const AttendanceChart: React.FC<{ loading: boolean }> = ({ loading }) => {
  const { t } = useTranslation();
  const { resData, data } = useAttendanceChartFeatures();
  const uid = React.useId().replace(/:/g, "");

  const totals = React.useMemo(() => {
    const present = data.reduce((sum, d) => sum + (d.present || 0), 0);
    const absent = data.reduce((sum, d) => sum + (d.absent || 0), 0);
    const all = present + absent;
    return {
      present,
      absent,
      rate: all > 0 ? Math.round((present / all) * 100) : null,
    };
  }, [data]);

  return (
    <GlassCard className="relative flex h-full min-h-[380px] flex-col p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <CardTitle>{t("admin_dashboard.attendance")}</CardTitle>
            {totals.rate !== null && (
              <span className="rounded-full border border-[hsl(var(--accent-primary)/0.3)] bg-[hsl(var(--accent-primary)/0.12)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
                {totals.rate}% present
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2 rounded-full bg-gradient-to-r from-teal-400 to-cyan-400 shadow-[0_0_8px_rgba(20,184,166,0.6)]" />
              Present ({totals.present})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2 rounded-full bg-gradient-to-r from-rose-500 to-orange-400 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
              Absent ({totals.absent})
            </span>
          </div>
        </div>
        <DropDown url="/list/attendances" />
      </div>

      {loading ? (
        <Skeleton className="mt-2 h-[270px] w-full rounded-2xl" />
      ) : resData.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          {t("admin_dashboard.no_data_available")}
        </div>
      ) : (
        <div className="mt-2 h-[265px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id={`present-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.48} />
                  <stop offset="60%" stopColor="#06b6d4" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id={`present-stroke-${uid}`} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#14b8a6" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
                <linearGradient id={`absent-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.36} />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.01} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="4 4"
                vertical={false}
                stroke="currentColor"
                className="text-foreground/[0.08]"
              />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "hsl(var(--fg-secondary))" }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(var(--fg-tertiary))" }}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ stroke: "hsl(var(--accent-primary))", strokeWidth: 1, strokeDasharray: "4 4" }}
                contentStyle={{
                  backgroundColor: "hsl(var(--glass-bg-strong))",
                  backdropFilter: "blur(24px)",
                  border: "1px solid hsl(var(--glass-border))",
                  borderRadius: "16px",
                  boxShadow: "0 14px 36px -12px rgba(15, 42, 68, 0.2)",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="present"
                name="Present"
                stroke={`url(#present-stroke-${uid})`}
                strokeWidth={3}
                fill={`url(#present-fill-${uid})`}
                dot={{ r: 4, fill: "#14b8a6", strokeWidth: 2, stroke: "#ffffff" }}
                activeDot={{ r: 6, fill: "#06b6d4", strokeWidth: 2, stroke: "#ffffff" }}
              />
              <Area
                type="monotone"
                dataKey="absent"
                name="Absent"
                stroke="#f43f5e"
                strokeWidth={2.5}
                fill={`url(#absent-fill-${uid})`}
                dot={{ r: 3.5, fill: "#f43f5e", strokeWidth: 2, stroke: "#ffffff" }}
                activeDot={{ r: 5.5, fill: "#f43f5e", strokeWidth: 2, stroke: "#ffffff" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </GlassCard>
  );
};

export default AttendanceChart;
