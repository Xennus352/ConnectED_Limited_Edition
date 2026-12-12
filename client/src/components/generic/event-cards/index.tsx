import React from "react";
import { formatDate } from "date-fns";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { Card, CardTitle } from "@/components/ui/card";
import { PropsI } from "./interface";
import DropDown from "./dropdown";
import Loading from "./loading";

const EventCards: React.FC<PropsI> = ({ data, textRows = 2, loading }) => {
  const { t } = useTranslation();

  return (
    <Card className="relative flex h-full flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <CardTitle className="text-base font-semibold tracking-tight">
          {t("admin_dashboard.events")}
        </CardTitle>
        <DropDown url="/list/events" />
      </div>

      <div className="flex-1 max-h-[420px] overflow-y-auto pr-0.5">
        {loading ? (
          <Loading textRows={textRows} />
        ) : data?.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("admin_dashboard.no_data_available")}
          </p>
        ) : (
          <ul className="divide-y divide-[hsl(var(--glass-border-strong))]">
            {data?.map(
              ({ _id, name, class: classN, startDate, endDate, description }) => (
                <li key={_id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/list/events/${_id}`}
                      className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-1"
                    >
                      {name}
                    </Link>
                    <span className="shrink-0 rounded-full border border-[hsl(var(--accent-primary)/0.25)] bg-[hsl(var(--accent-primary)/0.1)] px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {classN ? classN.name : t("data-table.general")}
                    </span>
                  </div>
                  {description && (
                    <p className={`mt-1 text-xs text-muted-foreground line-clamp-${textRows}`}>
                      {description}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums text-muted-foreground">
                    <time>
                      {formatDate(startDate, "hh:mm")} – {formatDate(endDate, "hh:mm a")}
                    </time>
                    <time>{formatDate(startDate, "d MMM yyyy")}</time>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </div>
    </Card>
  );
};

export default EventCards;
