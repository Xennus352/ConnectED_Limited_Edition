import React from "react";
import { Link } from "react-router-dom";

import useUserCardsFeatures from "./features";
import { Skeleton } from "@/components/ui/skeleton";
import { TiltCard } from "@/components/ui/glass/TiltCard";

const UserCards: React.FC<{ loading: boolean }> = ({ loading }) => {
  const { items } = useUserCardsFeatures();

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
      {items?.map((item) => (
        <TiltCard key={item._id} intensity={4.5} lift={3} className="h-full min-w-0">
          <Link
            to={`/list/${item.url}`}
            className="glass-strong flex h-full min-w-0 flex-col justify-between p-4 sm:p-5"
          >
            <p className="truncate text-xs font-medium text-muted-foreground">
              {item?.title}
            </p>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              {loading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <span className="font-display text-2xl font-bold leading-none tracking-tight tabular-nums text-foreground sm:text-[30px]">
                  {item.count}
                </span>
              )}
              <span className="text-[11px] font-semibold text-primary">
                Active
              </span>
            </div>
          </Link>
        </TiltCard>
      ))}
    </div>
  );
};

export default UserCards;
