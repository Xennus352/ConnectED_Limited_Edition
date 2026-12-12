// External imports
import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MdSunny } from "react-icons/md";
import { IoIosMoon } from "react-icons/io";

// Internal imports
import { toggleTheme } from "@/store/slices/theme";
import { useAppDispatch, useAppSelector } from "@/hooks/useRedux";
import { cn } from "@/lib/utils";

type PropsI = {
  className?: string;
};

const Theme: React.FC<PropsI> = ({ className }) => {
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector((state) => state.theme.themeMode);
  const isDark = themeMode === "dark";

  return (
    <motion.button
      type="button"
      onClick={() => dispatch(toggleTheme())}
      className={cn(
        "glass relative grid size-9 place-items-center overflow-hidden rounded-full",
        "text-foreground transition-colors duration-200",
        "hover:border-[hsl(var(--accent-primary)/0.4)] hover:bg-[hsl(var(--glass-bg-strong))]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      whileHover={{ scale: 1.06, rotate: isDark ? -10 : 10 }}
      whileTap={{ scale: 0.92 }}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        animate={{
          background: isDark
            ? "radial-gradient(circle at 30% 20%, hsl(var(--accent-tertiary) / 0.35), transparent 70%)"
            : "radial-gradient(circle at 30% 20%, hsl(var(--accent-warning) / 0.45), transparent 70%)",
        }}
        transition={{ duration: 0.4 }}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? "moon" : "sun"}
          className="relative grid place-items-center"
          initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
          transition={{ type: "spring", stiffness: 380, damping: 24 }}
        >
          {isDark ? (
            <IoIosMoon className="size-[18px] text-[hsl(var(--accent-tertiary))]" />
          ) : (
            <MdSunny className="size-[18px] text-[hsl(var(--accent-warning))]" />
          )}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
};

export default Theme;
