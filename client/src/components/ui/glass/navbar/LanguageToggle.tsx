"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Globe, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LanguageToggleProps {
  className?: string;
}

/** Animated language toggle: English ↔ Burmese with smooth text transition. */
export function LanguageToggle({ className }: LanguageToggleProps) {
  const { t, i18n } = useTranslation();
  const [isChanging, setIsChanging] = useState(false);
  const [mounted, setMounted] = useState(false);

  const currentLang = i18n.language?.split("-")[0] ?? "en";
  const labelText = currentLang === "mm" ? "English" : "Myanmar";

  useEffect(() => {
    setMounted(true);
  }, []);

  const switchLanguage = async (nextLang: string) => {
    setIsChanging(true);
    await new Promise((resolve) => setTimeout(resolve, 300)); // exit animation
    await i18n.changeLanguage(nextLang);
    localStorage.setItem("i18nextLng", nextLang);
    setIsChanging(false);
  };

  if (!mounted) return null;

  return (
    <motion.button
      onClick={() => switchLanguage(currentLang === "en" ? "mm" : "en")}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      className={cn(
        "relative flex items-center gap-2 rounded-xl px-3 py-1.5",
        "glass hover:bg-glass-bg-strong hover:border-glass-border-strong",
        "transition-all duration-200 ease-out",
        className
      )}
      aria-label={t("locale.toggle_language", "Switch language")}
      title={t("locale.toggle_language", "Switch language")}
    >
      <Globe className="size-4 shrink-0" />

      {/* Animated language label: fades out, switches, fades in */}
      <AnimatePresence mode="wait">
        <motion.span
          key={currentLang}
          initial={{ opacity: 0, x: -8, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 8, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className={cn(
            "text-xs font-semibold leading-none uppercase tracking-wider",
            isChanging ? "opacity-0" : "opacity-100"
          )}
        >
          {labelText}
        </motion.span>
      </AnimatePresence>

      {isChanging && (
        <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
      )}
    </motion.button>
  );
}

export default LanguageToggle;
