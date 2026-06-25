/** Decorative fixed layers for the marketing homepage (patterns + depth). */
export function LandingBackdrop() {
  return (
    <div class="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      {/* Base wash */}
      <div class="absolute inset-0 bg-[radial-gradient(ellipse_100%_70%_at_50%_-30%,oklch(0.55_0.04_250/0.14),transparent_55%)] dark:bg-[radial-gradient(ellipse_90%_60%_at_50%_-25%,oklch(0.45_0.03_255/0.08),transparent_50%)]" />

      {/* Corner blooms */}
      <div class="absolute -left-[20%] top-[8%] h-[min(520px,55vh)] w-[min(520px,55vw)] rounded-full bg-[radial-gradient(circle,oklch(0.6_0.05_230/0.12),transparent_68%)] blur-2xl dark:bg-[radial-gradient(circle,oklch(0.35_0.04_255/0.2),transparent_70%)]" />
      <div class="absolute -right-[15%] top-[35%] h-[min(400px,45vh)] w-[min(400px,45vw)] rounded-full bg-[radial-gradient(circle,oklch(0.65_0.04_200/0.1),transparent_70%)] blur-3xl dark:opacity-60" />
      <div class="absolute bottom-[5%] left-[10%] h-[280px] w-[280px] rounded-full bg-[radial-gradient(circle,oklch(0.5_0.03_255/0.08),transparent_65%)] blur-2xl dark:opacity-40" />

      {/* Square grid — fades toward bottom */}
      <div
        class="landing-pattern-grid absolute inset-0 opacity-[0.45] dark:opacity-[0.22]"
        style={{
          mask: "linear-gradient(to bottom, black 0%, black 35%, transparent 85%)",
          "-webkit-mask": "linear-gradient(to bottom, black 0%, black 35%, transparent 85%)",
        }}
      />

      {/* Dot field — stronger mid-page */}
      <div
        class="landing-pattern-dots absolute inset-0 opacity-30 dark:opacity-[0.18]"
        style={{
          mask: "linear-gradient(to bottom, transparent 0%, black 25%, black 70%, transparent 100%)",
          "-webkit-mask": "linear-gradient(to bottom, transparent 0%, black 25%, black 70%, transparent 100%)",
        }}
      />

      {/* Diagonal hatch — very subtle */}
      <div class="landing-pattern-diagonal absolute inset-0 opacity-[0.35] dark:opacity-[0.15]" />

      {/* Bottom vignette */}
      <div class="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,transparent_60%,oklch(0.968_0.008_250/0.85)_100%)] dark:bg-[linear-gradient(to_bottom,transparent_0%,transparent_55%,oklch(0.17_0.015_255/0.9)_100%)]" />
    </div>
  )
}

/** Section-local pattern behind content (relative parent required). */
export function SectionPattern(props: { variant: "grid" | "dots" | "lines" }) {
  const base = "pointer-events-none absolute inset-0 -z-[1] overflow-hidden rounded-[inherit]"
  return (
    <div class={base} aria-hidden>
      {props.variant === "grid" && (
        <div class="landing-pattern-grid h-full w-full opacity-[0.35] dark:opacity-20" />
      )}
      {props.variant === "dots" && (
        <div class="landing-pattern-dots h-full w-full opacity-25 dark:opacity-15" />
      )}
      {props.variant === "lines" && (
        <div class="landing-pattern-lines h-full w-full opacity-40 dark:opacity-20" />
      )}
    </div>
  )
}