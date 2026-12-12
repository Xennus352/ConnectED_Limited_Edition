import { useAppSelector } from "@/hooks/useRedux";

interface IDataPropsI {
  boys: number;
  girls: number;
}

const useChartFeatures = () => {
  const { themeMode } = useAppSelector((state) => state.theme);

  // Define colors for light and dark modes
  const colors =
    themeMode === "light"
      ? {
          total: "hsl(190 30% 96%)",
          boys: "hsl(var(--accent-primary))",
          girls: "hsl(190 72% 55%)",
        }
      : {
          total: "hsl(215 24% 18%)",
          boys: "hsl(var(--accent-primary))",
          girls: "hsl(190 72% 55%)",
        };

  const data = ({ boys, girls }: IDataPropsI) => [
    {
      name: "Total",
      count: boys + girls,
      fill: colors.total,
    },
    {
      name: "Girls",
      count: girls,
      fill: colors.girls,
    },
    {
      name: "Boys",
      count: boys,
      fill: colors.boys,
    },
  ];

  return { data };
};

export default useChartFeatures;
