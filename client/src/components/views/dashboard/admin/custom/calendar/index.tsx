import React, { useState } from "react";

import { GlassCard } from "@/components/ui/glass/GlassCard";
import { Calendar } from "@/components/ui/calendar";

/**
 * Realtime admin calendar.
 *
 * Selection lives in component state only — it is deliberately not written
 * to the URL, so changing days never navigates or adds a `?date=` entry.
 */
const CalendarComponent: React.FC<{loading:boolean}> = ({loading}) => {
  const [date, setDate] = useState<Date | undefined>(() => new Date());

  return (
    <GlassCard padding="none">
      <Calendar
        mode='single'
        selected={date}
        onSelect={setDate}
        defaultMonth={date}
        className='flex justify-center'
        captionLayout='dropdown-buttons'
        fromYear={1980}
        toYear={new Date().getFullYear() + 10}
        disabled={loading}
      />
    </GlassCard>
  );
};

export default CalendarComponent;
