import React, { useState } from "react";

import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";

/**
 * Realtime dashboard calendar.
 *
 * Selection lives in component state only — it is deliberately not written to
 * the URL, so changing days never navigates, remounts the page, or adds a
 * `?date=` history entry.
 */
const CalendarComponent: React.FC = () => {
  const [date, setDate] = useState<Date | undefined>(() => new Date());

  return (
    <Card className='p-1.5'>
      <Calendar
        mode='single'
        selected={date}
        onSelect={setDate}
        defaultMonth={date}
        className='flex justify-center'
      />
    </Card>
  );
};

export default CalendarComponent;
