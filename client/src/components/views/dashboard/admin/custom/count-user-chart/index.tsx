import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";

import DropDown from "../dropdown";
import CardTitle from "../card-title";
import StudentBreakdownModal from "./StudentBreakdownModal";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsService } from "@/services/analytics";

const CountUserChart: React.FC<{ loading: boolean }> = ({ loading }) => {
  const { t } = useTranslation();
  const { getAnalytics } = useAnalyticsService();
  const uid = React.useId().replace(/:/g, "");
  const [modalOpen, setModalOpen] = useState(false);

  const { data } = getAnalytics;

  const boys = data?.maleStudents ?? 0;
  const girls = data?.femaleStudents ?? 0;
  const total = data?.studentsCount ?? boys + girls;
  const genderSum = boys + girls;
  const boysPct = genderSum > 0 ? Math.round((boys / genderSum) * 100) : 0;
  const girlsPct = genderSum > 0 ? 100 - boysPct : 0;

  // Dual concentric liquid SVG rings
  const outerR = 72;
  const innerR = 54;
  const outerCirc = 2 * Math.PI * outerR;
  const innerCirc = 2 * Math.PI * innerR;
  const boysOffset = outerCirc * (1 - boysPct / 100);
  const girlsOffset = innerCirc * (1 - girlsPct / 100);

  return (
    <>
      <GlassCard
        role="button"
        tabIndex={0}
        aria-label="Open Student Enrollment Explorer"
        onClick={() => setModalOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setModalOpen(true);
          }
        }}
        className="group relative flex h-full min-h-[380px] cursor-pointer flex-col justify-between p-5 transition-all hover:ring-1 hover:ring-primary/35"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle>{t("admin_dashboard.students")}</CardTitle>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Enrollment distribution</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <SlidersHorizontal className="size-2.5" />
                Filter
              </span>
            </p>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <DropDown url="/list/students" />
          </div>
        </div>

      {loading ? (
        <Skeleton className="mt-4 h-[290px] w-full rounded-2xl" />
      ) : (
        <div className="mt-3 flex flex-1 flex-col items-center justify-between gap-4">
          {/* Luminous Liquid Dual-Ring SVG */}
          <div className="relative flex size-48 items-center justify-center">
            <svg viewBox="0 0 180 180" className="size-full -rotate-90 overflow-visible">
              <defs>
                <linearGradient id={`boys-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#14b8a6" />
                  <stop offset="55%" stopColor="#06b6d4" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
                <linearGradient id={`girls-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="55%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
                <filter id={`ring-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft glass tracks */}
              <circle
                cx="90"
                cy="90"
                r={outerR}
                fill="none"
                stroke="currentColor"
                className="text-foreground/[0.06]"
                strokeWidth="12"
              />
              <circle
                cx="90"
                cy="90"
                r={innerR}
                fill="none"
                stroke="currentColor"
                className="text-foreground/[0.06]"
                strokeWidth="12"
              />

              {/* Animated liquid Boys ring */}
              <motion.circle
                cx="90"
                cy="90"
                r={outerR}
                fill="none"
                stroke={`url(#boys-grad-${uid})`}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={outerCirc}
                initial={{ strokeDashoffset: outerCirc }}
                animate={{ strokeDashoffset: boysOffset }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                filter={`url(#ring-glow-${uid})`}
              />

              {/* Animated liquid Girls ring */}
              <motion.circle
                cx="90"
                cy="90"
                r={innerR}
                fill="none"
                stroke={`url(#girls-grad-${uid})`}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={innerCirc}
                initial={{ strokeDashoffset: innerCirc }}
                animate={{ strokeDashoffset: girlsOffset }}
                transition={{ duration: 0.95, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                filter={`url(#ring-glow-${uid})`}
              />
            </svg>

            {/* Center KPI */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-3xl font-bold leading-none tabular-nums tracking-tight text-foreground">
                {total}
              </span>
              <span className="mt-1 text-[11px] font-medium text-muted-foreground">
                Total
              </span>
            </div>
          </div>

          {/* Liquid Progress Breakdown Pills */}
          <div className="grid w-full grid-cols-2 gap-2.5">
            <div className="glass-subtle rounded-2xl p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                  <span className="size-2 rounded-full bg-gradient-to-r from-teal-400 to-sky-500" />
                  {t("admin_dashboard.boys")}
                </span>
                <span className="font-semibold tabular-nums text-foreground">{boysPct}%</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                {boys}
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 via-cyan-400 to-blue-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${boysPct}%` }}
                  transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>

            <div className="glass-subtle rounded-2xl p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                  <span className="size-2 rounded-full bg-gradient-to-r from-purple-500 to-pink-500" />
                  {t("admin_dashboard.girls")}
                </span>
                <span className="font-semibold tabular-nums text-foreground">{girlsPct}%</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
                {girls}
              </p>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.06]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${girlsPct}%` }}
                  transition={{ duration: 0.85, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      </GlassCard>

      <StudentBreakdownModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
};

export default CountUserChart;
