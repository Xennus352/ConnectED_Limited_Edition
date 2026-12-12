"use client";

import { SafeDashboardBackground, SceneBackgroundBoundary } from "./SceneBackground";

/**
 * Lazily-imported, guarded dashboard background. Keeps three.js out of
 * the mobile critical path while never letting a WebGL failure crash
 * the dashboard — the CSS liquid ground is the fallback.
 */
export default function LazyDashboardBackground({ className }: { className?: string }) {
  return (
    <SceneBackgroundBoundary>
      <SafeDashboardBackground className={className} />
    </SceneBackgroundBoundary>
  );
}
