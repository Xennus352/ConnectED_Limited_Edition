import React from "react";
import { useTranslation } from "react-i18next";

import { Chart } from "./customs";
import CardTitle from "../card-title";
import { GlassCard } from "@/components/ui/glass/GlassCard";
import useFinanceChartFeatures from "./features";
import { Skeleton } from "@/components/ui/skeleton";

const FinanceChart: React.FC<{loading: boolean}> = ({loading}) => {
  const { t } = useTranslation();
  const { data } = useFinanceChartFeatures();
  const hasCosts = data.some((item: { fuel?: number; maintenance?: number }) => (item.fuel ?? 0) > 0 || (item.maintenance ?? 0) > 0);

  return (
    <GlassCard className='relative h-[340px]'>
      <CardTitle>Transport operating costs</CardTitle>


      {/* ---------------------- CHART ---------------------- */}
      {loading ? <Skeleton className='h-[270px] w-full mt-2' /> : !hasCosts ? (
        <p>{t('admin_dashboard.no_data_available')}</p>
      ) : (
        <Chart data={data} />
      )}
    </GlassCard>
  );
};

export default FinanceChart;
