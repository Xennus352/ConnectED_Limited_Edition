import { useAnalyticsService } from "@/services/analytics";

const useFinanceChartFeatures = () => {
  const { getAnalytics } = useAnalyticsService();
  return { data: getAnalytics.data?.transportCostsByMonth ?? [] };
};

export default useFinanceChartFeatures;
