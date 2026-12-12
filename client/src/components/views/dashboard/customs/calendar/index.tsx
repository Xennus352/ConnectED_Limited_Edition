"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Calendar as CalendarIcon } from "lucide-react";

import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";

const CalendarComponent: React.FC = () => {
  const { t } = useTranslation();
  const [date, setDate] = useState<Date | undefined>(new Date());

  // Realtime clock: sync the date every minute so the calendar stays
  // current without any URL query parameters.
  useEffect(() => {
    const interval = setInterval(() => {
      setDate((current) => {
        const now = new Date();
        // Only update if the day changed; keep the selected date otherwise.
        if (
          current &&
          current.getFullYear() === now.getFullYear() &&
          current.getMonth() === now.getMonth() &&
          current.getDate() === now.getDate()
        ) {
          return current;
        }
        return now;
      });
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-3"
    >
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between p-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-5 w-5 text-primary" />
            <CardTitle className="text-base font-semibold tracking-tight">{t("admin_dashboard.calendar", "Calendar")}</CardTitle>
          </div>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <span>{new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date())}</span>
          </motion.div>
        </CardHeader>
        <div className="px-2 pb-3 pt-1 overflow-x-auto">
          <Calendar
            mode='single'
            selected={date}
            onSelect={setDate}
            className='mx-auto w-fit rounded-2xl'
          />
        </div>
      </Card>
    </motion.div>
  );
};

export default CalendarComponent;
