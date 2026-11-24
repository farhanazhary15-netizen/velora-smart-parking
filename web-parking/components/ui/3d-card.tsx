"use client";

import * as React from "react";
import Image from "next/image";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Car,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type VeloraStatusTone = "optimal" | "normal" | "busy" | "full" | "alert";

export interface VeloraResidenceCardProps {
  title?: string;
  subtitle?: string;
  imageUrl: string;
  imageAlt?: string;
  actionText?: string;
  onActionClick?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  href?: string;
  liveBadgeText?: string;
  statusTone?: VeloraStatusTone;
  /** When true, renders only the clean building photo inside the 3D tilt frame without scrims, badges, text, or buttons */
  cleanPhoto?: boolean;
  className?: string;
}

/** Alias preserved for 21st.dev InteractiveTravelCard consumers. */
export type InteractiveTravelCardProps = VeloraResidenceCardProps;

const STATUS_BADGE_CONFIG: Record<
  VeloraStatusTone,
  {
    label: string;
    containerClass: string;
    Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  }
> = {
  optimal: {
    label: "Optimal",
    containerClass: "bg-slate-950/90 text-white border-emerald-400/60",
    Icon: CheckCircle2,
  },
  normal: {
    label: "Tersedia",
    containerClass: "bg-slate-950/90 text-white border-white/25",
    Icon: Car,
  },
  busy: {
    label: "Padat",
    containerClass: "bg-amber-950/95 text-amber-100 border-amber-400/70",
    Icon: AlertTriangle,
  },
  full: {
    label: "Penuh",
    containerClass: "bg-red-950/95 text-red-100 border-red-400/70",
    Icon: AlertTriangle,
  },
  alert: {
    label: "Peringatan",
    containerClass: "bg-red-950/95 text-red-100 border-red-400/70",
    Icon: AlertTriangle,
  },
};

/**
 * Interactive 3D Hero Card for Velora Residences / Basement B1.
 * Respects `prefers-reduced-motion` and animates only `transform` and `opacity`.
 */
export const VeloraResidenceCard = React.forwardRef<
  HTMLDivElement,
  VeloraResidenceCardProps
>(
  (
    {
      title,
      subtitle,
      imageUrl,
      imageAlt,
      actionText,
      onActionClick,
      secondaryActionLabel,
      onSecondaryAction,
      href,
      liveBadgeText,
      statusTone = "optimal",
      cleanPhoto = false,
      className,
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion();
    const mouseX = useMotionValue(0);
    const mouseY = useMotionValue(0);

    const springConfig = { damping: 20, stiffness: 160 };
    const springX = useSpring(mouseX, springConfig);
    const springY = useSpring(mouseY, springConfig);

    // Subtle ±6deg tilt appropriate for a large Hero card
    const rotateX = useTransform(springY, [-0.5, 0.5], ["6deg", "-6deg"]);
    const rotateY = useTransform(springX, [-0.5, 0.5], ["-6deg", "6deg"]);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (shouldReduceMotion) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xPct = (e.clientX - rect.left) / rect.width - 0.5;
      const yPct = (e.clientY - rect.top) / rect.height - 0.5;
      mouseX.set(xPct);
      mouseY.set(yPct);
    };

    const handleMouseLeave = () => {
      mouseX.set(0);
      mouseY.set(0);
    };

    const statusConfig = STATUS_BADGE_CONFIG[statusTone] ?? STATUS_BADGE_CONFIG.optimal;
    const StatusIcon = statusConfig.Icon;
    const resolvedAlt =
      imageAlt ||
      [title, subtitle].filter(Boolean).join(" — ") ||
      "Velora Residences — Smart Parking";

    return (
      <div className={cn("w-full", className)} style={{ perspective: "1200px" }}>
        <motion.div
          ref={ref}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          style={
            shouldReduceMotion
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  transformStyle: "preserve-3d",
                }
          }
          className={cn(
            "relative w-full aspect-[4/3] sm:aspect-[16/10] min-h-[280px] max-h-[440px]",
            "overflow-hidden rounded-2xl border shadow-2xl",
            cleanPhoto
              ? "border-slate-200 bg-slate-100"
              : "border-slate-200/80 bg-slate-900"
          )}
        >
          {/* Architectural building photo (optimized Next.js Image) */}
          <Image
            src={imageUrl}
            alt={resolvedAlt}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />

          {!cleanPhoto ? (
            <>
              {/* Top & bottom dark scrims for guaranteed WCAG AA white-text contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/25 to-slate-950/90"
              />

              {/* Card foreground content */}
              <div
                style={
                  shouldReduceMotion ? undefined : { transform: "translateZ(24px)" }
                }
                className="relative flex h-full w-full flex-col justify-between p-4 sm:p-6 text-white"
              >
                {/* Top row: Live status badge + optional external link */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {liveBadgeText ? (
                      <div
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums shadow-sm",
                          statusConfig.containerClass
                        )}
                      >
                        <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>{liveBadgeText}</span>
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm",
                          statusConfig.containerClass
                        )}
                      >
                        <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>{statusConfig.label}</span>
                      </div>
                    )}
                  </div>

                  {href ? (
                    <motion.a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      whileHover={shouldReduceMotion ? undefined : { scale: 1.06 }}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.96 }}
                      aria-label={`Buka detail ${title || "Velora Residences"}`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-slate-950/90 text-white shadow-sm hover:bg-slate-800"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden />
                    </motion.a>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/85 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                      <span>Smart Bollard</span>
                    </div>
                  )}
                </div>

                {/* Bottom block: Title, subtitle, and high-contrast solid CTA actions */}
                <div className="space-y-3 sm:space-y-4">
                  {title || subtitle ? (
                    <div className="space-y-1">
                      {title ? (
                        <h2 className="text-lg sm:text-2xl font-bold leading-tight tracking-tight text-white">
                          {title}
                        </h2>
                      ) : null}
                      {subtitle ? (
                        <p className="text-xs sm:text-sm font-normal leading-snug text-slate-200">
                          {subtitle}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {actionText || (secondaryActionLabel && onSecondaryAction) ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      {actionText ? (
                        <motion.button
                          type="button"
                          onClick={onActionClick}
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                          className={cn(
                            "inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5",
                            "bg-[#0F172A] text-white text-sm font-semibold",
                            "border border-amber-400/70 shadow-md hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                          )}
                        >
                          <span>{actionText}</span>
                          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
                        </motion.button>
                      ) : null}

                      {secondaryActionLabel && onSecondaryAction ? (
                        <motion.button
                          type="button"
                          onClick={onSecondaryAction}
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5",
                            "bg-[#92400E] text-white text-sm font-semibold",
                            "border border-amber-300/40 shadow-md hover:bg-[#78350F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                          )}
                        >
                          <span>{secondaryActionLabel}</span>
                        </motion.button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </motion.div>
      </div>
    );
  }
);

VeloraResidenceCard.displayName = "VeloraResidenceCard";

export const InteractiveTravelCard = VeloraResidenceCard;
