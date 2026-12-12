import { useAnalyticsService } from "@/services/analytics";

type AttendanceDay = { date: string; name: string; present: number; absent: number };

const useAttendanceChartFeatures = () => {
  const { getAnalytics } = useAnalyticsService();
  const data = (getAnalytics.data?.attendanceByDay ?? []) as AttendanceDay[];
  const hasRecords = data.some((day) => day.present + day.absent > 0);
  return { data, resData: hasRecords ? data : [] };
};

export default useAttendanceChartFeatures;
