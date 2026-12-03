'use client'

import { clsxm } from '@zolplay/utils'
import Link from 'next/link'
import React from 'react'

import {
  type AiDailyArchiveItem,
  type AiDailyArchiveMonthGroup,
  type AiDailySelectedPeriod,
  buildAiDailyArchiveTree,
  formatCompactIssueDate,
  getInitialExpandedKeys,
  getInitialSelectedPeriod,
} from '~/lib/ai-daily-archive'
import { getMessages, type Locale, localizePath } from '~/lib/i18n'

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={clsxm(
        'h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-150 dark:text-zinc-500',
        open && 'rotate-90 text-lime-600 dark:text-lime-400'
      )}
    >
      <path
        d="M6 3.5L10.5 8L6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AiDailyArchiveNav({
  items,
  activeSlug,
  activeDate,
  currentDate,
  locale = 'zh',
}: {
  items: AiDailyArchiveItem[]
  activeSlug: string
  activeDate: string
  currentDate: string
  locale?: Locale
}) {
  const t = getMessages(locale).aiDaily
  const desktopStripRef = React.useRef<HTMLElement>(null)
  const mobileNavRef = React.useRef<HTMLElement>(null)

  const tree = React.useMemo(
    () => buildAiDailyArchiveTree(items, currentDate),
    [items, currentDate]
  )

  const [selectedPeriod, setSelectedPeriod] =
    React.useState<AiDailySelectedPeriod>(() =>
      getInitialSelectedPeriod(tree, activeSlug)
    )
  const [expandedYears, setExpandedYears] = React.useState<Set<string>>(
    () => getInitialExpandedKeys(tree, activeSlug).expandedYears
  )
  const [expandedMonths, setExpandedMonths] = React.useState<Set<string>>(
    () => getInitialExpandedKeys(tree, activeSlug).expandedMonths
  )
  const [mobileOpen, setMobileOpen] = React.useState(false)

  // Always reveal the active historical issue when navigating across routes
  React.useEffect(() => {
    setSelectedPeriod(getInitialSelectedPeriod(tree, activeSlug))

    const needed = getInitialExpandedKeys(tree, activeSlug)
    if (needed.expandedYears.size > 0) {
      setExpandedYears((prev) => {
        let changed = false
        const next = new Set(prev)
        needed.expandedYears.forEach((y) => {
          if (!next.has(y)) {
            next.add(y)
            changed = true
          }
        })
        return changed ? next : prev
      })
    }
    if (needed.expandedMonths.size > 0) {
      setExpandedMonths((prev) => {
        let changed = false
        const next = new Set(prev)
        needed.expandedMonths.forEach((m) => {
          if (!next.has(m)) {
            next.add(m)
            changed = true
          }
        })
        return changed ? next : prev
      })
    }
  }, [activeSlug, tree])

  // Keep the active pill centered inside the desktop horizontal strip without affecting window.scrollY
  React.useEffect(() => {
    const strip = desktopStripRef.current
    if (!strip || strip.clientWidth === 0) return

    const activeEl = strip.querySelector<HTMLElement>(
      '[data-archive-active="true"]'
    )
    if (!activeEl) {
      strip.scrollLeft = 0
      return
    }

    const stripRect = strip.getBoundingClientRect()
    const linkRect = activeEl.getBoundingClientRect()
    if (
      linkRect.left < stripRect.left + 8 ||
      linkRect.right > stripRect.right - 8
    ) {
      const offsetWithinStrip =
        linkRect.left -
        stripRect.left +
        strip.scrollLeft -
        strip.clientWidth / 2 +
        linkRect.width / 2
      strip.scrollLeft = Math.max(0, offsetWithinStrip)
    }
  }, [activeSlug, selectedPeriod])

  // Keep the active archive link visible inside the mobile <nav> drawer without moving window.scrollY
  React.useEffect(() => {
    if (!mobileOpen) return
    const nav = mobileNavRef.current
    if (!nav || nav.clientHeight === 0) return

    const activeEl = nav.querySelector<HTMLElement>(
      '[data-archive-active="true"]'
    )
    if (!activeEl) return

    const navRect = nav.getBoundingClientRect()
    const linkRect = activeEl.getBoundingClientRect()
    if (
      linkRect.top < navRect.top + 8 ||
      linkRect.bottom > navRect.bottom - 8
    ) {
      const offsetWithinNav =
        linkRect.top -
        navRect.top +
        nav.scrollTop -
        nav.clientHeight / 2 +
        linkRect.height / 2
      nav.scrollTop = Math.max(0, offsetWithinNav)
    }
  }, [activeSlug, mobileOpen, expandedMonths, expandedYears])

  const toggleYear = (year: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev)
      if (next.has(year)) {
        next.delete(year)
      } else {
        next.add(year)
      }
      return next
    })
  }

  const toggleMonth = (yearMonth: string) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev)
      if (next.has(yearMonth)) {
        next.delete(yearMonth)
      } else {
        next.add(yearMonth)
      }
      return next
    })
  }

  const activePastYearGroup =
    selectedPeriod.kind === 'past-year'
      ? tree.pastYears.find((y) => y.year === selectedPeriod.year)
      : undefined

  const activePastYearMonthGroup =
    selectedPeriod.kind === 'past-year' && activePastYearGroup
      ? activePastYearGroup.months.find(
          (m) => m.yearMonth === selectedPeriod.yearMonth
        ) ?? activePastYearGroup.months[0]
      : undefined

  const desktopItems: AiDailyArchiveItem[] = React.useMemo(() => {
    if (
      selectedPeriod.kind === 'current-month' &&
      tree.currentMonthItems.length > 0
    ) {
      return tree.currentMonthItems
    }
    if (selectedPeriod.kind === 'past-month') {
      const group = tree.pastMonthsInCurrentYear.find(
        (m) => m.yearMonth === selectedPeriod.yearMonth
      )
      if (group) return group.items
    }
    if (selectedPeriod.kind === 'past-year' && activePastYearMonthGroup) {
      return activePastYearMonthGroup.items
    }
    if (selectedPeriod.kind === 'other' && tree.otherItems.length > 0) {
      return tree.otherItems
    }

    return (
      (tree.currentMonthItems.length > 0 && tree.currentMonthItems) ||
      tree.pastMonthsInCurrentYear[0]?.items ||
      tree.pastYears[0]?.months[0]?.items ||
      tree.otherItems
    )
  }, [activePastYearMonthGroup, selectedPeriod, tree])

  const renderPeriodTab = ({
    key,
    label,
    title,
    count,
    isSelected,
    containsActive,
    onClick,
  }: {
    key: string
    label: string
    title?: string
    count: number
    isSelected: boolean
    containsActive: boolean
    onClick: () => void
  }) => (
    <button
      key={key}
      type="button"
      title={title ?? label}
      aria-pressed={isSelected}
      aria-label={`${label} (${t.archiveGroupCount(count)})`}
      onClick={onClick}
      className={clsxm(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition',
        isSelected
          ? 'border-lime-500/45 bg-lime-50/80 font-semibold text-lime-800 dark:border-lime-400/40 dark:bg-lime-950/30 dark:text-lime-200'
          : 'border-zinc-200/80 bg-zinc-50/70 font-medium text-zinc-600 hover:border-lime-500/30 hover:text-zinc-900 dark:border-zinc-700/70 dark:bg-zinc-800/50 dark:text-zinc-300 dark:hover:text-zinc-100'
      )}
    >
      {!isSelected && containsActive && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime-600 dark:bg-lime-400"
        />
      )}
      <span>{label}</span>
      <span
        className={clsxm(
          'rounded px-1 py-0.5 text-[11px] font-medium leading-none tabular-nums',
          isSelected
            ? 'bg-lime-500/15 text-lime-700 dark:bg-lime-400/20 dark:text-lime-200'
            : 'bg-zinc-200/70 text-zinc-500 dark:bg-zinc-700/80 dark:text-zinc-400'
        )}
      >
        {count}
      </span>
    </button>
  )

  const renderMobileIssueLink = (
    item: AiDailyArchiveItem,
    compact = false
  ) => {
    const isCurrent = item.slug === activeSlug
    const href = localizePath(`/ai/${item.slug}`, locale)

    return (
      <Link
        key={item.slug}
        href={href}
        title={item.title}
        aria-current={isCurrent ? 'page' : undefined}
        data-archive-active={isCurrent ? 'true' : undefined}
        onClick={() => setMobileOpen(false)}
        className={clsxm(
          'flex items-center justify-between gap-2 rounded-xl border px-3 text-xs transition',
          compact ? 'py-1.5' : 'py-2',
          isCurrent
            ? 'border-lime-500/50 bg-lime-50/70 font-semibold text-lime-700 dark:border-lime-400/40 dark:bg-lime-950/25 dark:text-lime-300'
            : 'border-zinc-100 bg-zinc-50/60 font-medium text-zinc-700 hover:border-lime-500/30 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300'
        )}
      >
        <span className="inline-flex shrink-0 items-center gap-1.5">
          {isCurrent && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-lime-400"
            />
          )}
          <time dateTime={item.date}>{item.date}</time>
        </span>
        {item.isLatest ? (
          <span className="shrink-0 rounded bg-lime-500/15 px-1.5 py-0.5 text-xs font-semibold text-lime-700 dark:bg-lime-400/15 dark:text-lime-300">
            {t.latestBadge}
          </span>
        ) : (
          item.primaryTag && (
            <span className="truncate text-zinc-400 dark:text-zinc-500">
              {item.primaryTag}
            </span>
          )
        )}
      </Link>
    )
  }

  const renderMobileMonthGroup = (
    group: AiDailyArchiveMonthGroup,
    label: string,
    nestedInYear = false
  ) => {
    const isOpen = expandedMonths.has(group.yearMonth)
    const containsActive = group.items.some((item) => item.slug === activeSlug)

    return (
      <div key={group.yearMonth}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => toggleMonth(group.yearMonth)}
          className={clsxm(
            'flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition',
            containsActive
              ? 'border-lime-500/35 bg-lime-50/50 font-semibold text-lime-800 dark:border-lime-400/30 dark:bg-lime-950/20 dark:text-lime-200'
              : 'border-zinc-200/70 bg-zinc-50/70 font-medium text-zinc-700 hover:border-lime-500/30 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300 dark:hover:text-zinc-100',
            nestedInYear && 'text-[12px]'
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <ChevronIcon open={isOpen} />
            <span className="truncate">{label}</span>
            {!isOpen && containsActive && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime-600 dark:bg-lime-400"
              />
            )}
          </span>
          <span className="shrink-0 rounded-md bg-zinc-200/70 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-700/70 dark:text-zinc-300">
            {t.archiveGroupCount(group.items.length)}
          </span>
        </button>

        {isOpen && (
          <div className="ml-2 mt-1.5 space-y-1 border-l border-zinc-200/80 pl-2 dark:border-zinc-700/60">
            {group.items.map((item) => renderMobileIssueLink(item, true))}
          </div>
        )}
      </div>
    )
  }

  const hasGroupedHistory =
    tree.pastMonthsInCurrentYear.length > 0 || tree.pastYears.length > 0
  const currentMonthNum = Number(tree.currentYearMonth.slice(5, 7))

  const mobileTreeContent = (
    <>
      {tree.currentMonthItems.length > 0 && (
        <div className="space-y-1.5">
          {hasGroupedHistory && (
            <div className="px-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              {t.archiveCurrentMonthLabel(tree.currentYear, currentMonthNum)}
            </div>
          )}
          {tree.currentMonthItems.map((item) => renderMobileIssueLink(item))}
        </div>
      )}

      {tree.pastMonthsInCurrentYear.length > 0 && (
        <div className="space-y-1.5">
          {tree.pastMonthsInCurrentYear.map((group) =>
            renderMobileMonthGroup(
              group,
              t.archiveMonthLabel(group.year, group.month),
              false
            )
          )}
        </div>
      )}

      {tree.pastYears.length > 0 && (
        <div className="space-y-1.5">
          {tree.pastYears.map((yearGroup) => {
            const isYearOpen = expandedYears.has(yearGroup.year)
            const containsActive = yearGroup.months.some((m) =>
              m.items.some((item) => item.slug === activeSlug)
            )

            return (
              <div key={yearGroup.year}>
                <button
                  type="button"
                  aria-expanded={isYearOpen}
                  onClick={() => toggleYear(yearGroup.year)}
                  className={clsxm(
                    'flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition',
                    containsActive
                      ? 'border-lime-500/35 bg-lime-50/50 font-semibold text-lime-800 dark:border-lime-400/30 dark:bg-lime-950/20 dark:text-lime-200'
                      : 'border-zinc-200/80 bg-zinc-100/70 font-semibold text-zinc-800 hover:border-lime-500/30 dark:border-zinc-700/70 dark:bg-zinc-800/70 dark:text-zinc-200'
                  )}
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <ChevronIcon open={isYearOpen} />
                    <span>{t.archiveYearLabel(yearGroup.year)}</span>
                    {!isYearOpen && containsActive && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime-600 dark:bg-lime-400"
                      />
                    )}
                  </span>
                  <span className="shrink-0 rounded-md bg-zinc-200/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-700/80 dark:text-zinc-300">
                    {t.archiveGroupCount(yearGroup.totalCount)}
                  </span>
                </button>

                {isYearOpen && (
                  <div className="ml-2 mt-1.5 space-y-1.5 border-l border-zinc-200/80 pl-2 dark:border-zinc-700/60">
                    {yearGroup.months.map((monthGroup) =>
                      renderMobileMonthGroup(
                        monthGroup,
                        t.archiveMonthShortLabel(monthGroup.month),
                        true
                      )
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tree.otherItems.length > 0 && (
        <div className="space-y-1.5">
          {tree.otherItems.map((item) => renderMobileIssueLink(item))}
        </div>
      )}
    </>
  )

  return (
    <>
      {/* Mobile / Tablet compact collapsible archive bar */}
      <div className="mb-3 rounded-2xl border border-zinc-200/80 bg-white/80 px-4 py-3 shadow-sm dark:border-zinc-700/50 dark:bg-zinc-900/70 lg:hidden">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200"
        >
          <span className="truncate">
            {t.archiveMobileSummary(activeDate, items.length)}
          </span>
          <span className="shrink-0 text-zinc-400 dark:text-zinc-500">
            {mobileOpen
              ? t.archiveMobileToggleClose
              : t.archiveMobileToggleOpen}
          </span>
        </button>

        {mobileOpen && (
          <div className="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
            <nav
              ref={mobileNavRef}
              aria-label={t.mobileArchiveNavAria}
              className="max-h-72 space-y-2 overflow-y-auto pr-1"
            >
              {mobileTreeContent}
            </nav>
          </div>
        )}
      </div>

      {/* Desktop full-width two-row horizontal archive bar above content grid */}
      <section
        aria-label={t.desktopArchiveNavAria}
        className="mb-6 hidden rounded-2xl border border-zinc-100 bg-white/80 px-4 py-3 shadow-sm dark:border-zinc-700/40 dark:bg-zinc-900/60 lg:block"
      >
        {/* Row 1: Fixed heading + Period selector tabs */}
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {t.archiveHeading}
            </h2>
            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              {t.archiveTotal(items.length)}
            </span>
            <span
              aria-hidden="true"
              className="ml-0.5 h-3.5 w-px bg-zinc-200 dark:bg-zinc-700"
            />
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            {tree.currentMonthItems.length > 0 &&
              renderPeriodTab({
                key: `current-${tree.currentYearMonth}`,
                label: t.archiveCurrentMonthLabel(
                  tree.currentYear,
                  currentMonthNum
                ),
                count: tree.currentMonthItems.length,
                isSelected: selectedPeriod.kind === 'current-month',
                containsActive: tree.currentMonthItems.some(
                  (item) => item.slug === activeSlug
                ),
                onClick: () => setSelectedPeriod({ kind: 'current-month' }),
              })}

            {tree.pastMonthsInCurrentYear.map((group, idx) => {
              const showYearInLabel =
                tree.currentMonthItems.length === 0 && idx === 0
              const fullLabel = t.archiveMonthLabel(group.year, group.month)
              const label = showYearInLabel
                ? fullLabel
                : t.archiveMonthShortLabel(group.month)
              return renderPeriodTab({
                key: group.yearMonth,
                label,
                title: fullLabel,
                count: group.items.length,
                isSelected:
                  selectedPeriod.kind === 'past-month' &&
                  selectedPeriod.yearMonth === group.yearMonth,
                containsActive: group.items.some(
                  (item) => item.slug === activeSlug
                ),
                onClick: () =>
                  setSelectedPeriod({
                    kind: 'past-month',
                    yearMonth: group.yearMonth,
                  }),
              })
            })}

            {tree.pastYears.map((yearGroup) => {
              const containsActive = yearGroup.months.some((m) =>
                m.items.some((item) => item.slug === activeSlug)
              )
              return renderPeriodTab({
                key: yearGroup.year,
                label: t.archiveYearLabel(yearGroup.year),
                count: yearGroup.totalCount,
                isSelected:
                  selectedPeriod.kind === 'past-year' &&
                  selectedPeriod.year === yearGroup.year,
                containsActive,
                onClick: () => {
                  if (yearGroup.months.length === 0) return
                  const activeMonth = yearGroup.months.find((m) =>
                    m.items.some((item) => item.slug === activeSlug)
                  )
                  setSelectedPeriod({
                    kind: 'past-year',
                    year: yearGroup.year,
                    yearMonth: (activeMonth ?? yearGroup.months[0]).yearMonth,
                  })
                },
              })
            })}

            {tree.otherItems.length > 0 &&
              renderPeriodTab({
                key: 'other',
                label: t.archiveOtherLabel,
                count: tree.otherItems.length,
                isSelected: selectedPeriod.kind === 'other',
                containsActive: tree.otherItems.some(
                  (item) => item.slug === activeSlug
                ),
                onClick: () => setSelectedPeriod({ kind: 'other' }),
              })}
          </div>
        </div>

        {/* Conditional Sub-Row: Month selector when inspecting a past year */}
        {selectedPeriod.kind === 'past-year' && activePastYearGroup && (
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-zinc-100 pt-2 dark:border-zinc-800">
            <span className="shrink-0 pr-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              {t.archiveYearLabel(activePastYearGroup.year)}
            </span>
            {activePastYearGroup.months.map((monthGroup) =>
              renderPeriodTab({
                key: monthGroup.yearMonth,
                label: t.archiveMonthShortLabel(monthGroup.month),
                title: t.archiveMonthLabel(
                  monthGroup.year,
                  monthGroup.month
                ),
                count: monthGroup.items.length,
                isSelected:
                  activePastYearMonthGroup?.yearMonth === monthGroup.yearMonth,
                containsActive: monthGroup.items.some(
                  (item) => item.slug === activeSlug
                ),
                onClick: () =>
                  setSelectedPeriod({
                    kind: 'past-year',
                    year: activePastYearGroup.year,
                    yearMonth: monthGroup.yearMonth,
                  }),
              })
            )}
          </div>
        )}

        {/* Row 2: Single-row compact MM-DD issue pills */}
        <div className="mt-2.5 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
          <nav
            ref={desktopStripRef}
            aria-label={t.desktopArchiveNavAria}
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {desktopItems.map((item) => {
              const isCurrent = item.slug === activeSlug
              const href = localizePath(`/ai/${item.slug}`, locale)
              const fullTitle = item.title.includes(item.date)
                ? item.title
                : `${item.date} · ${item.title}`

              return (
                <Link
                  key={item.slug}
                  href={href}
                  title={fullTitle}
                  aria-current={isCurrent ? 'page' : undefined}
                  data-archive-active={isCurrent ? 'true' : undefined}
                  className={clsxm(
                    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs transition',
                    isCurrent
                      ? 'border-lime-500/50 bg-lime-50/80 font-semibold text-lime-700 dark:border-lime-400/40 dark:bg-lime-950/30 dark:text-lime-300'
                      : 'border-zinc-200/70 bg-zinc-50/70 font-medium text-zinc-700 hover:border-lime-500/35 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-300 dark:hover:text-zinc-100'
                  )}
                >
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-lime-400"
                    />
                  )}
                  <time dateTime={item.date} className="tabular-nums">
                    {formatCompactIssueDate(item.date)}
                  </time>
                  {item.isLatest && (
                    <span className="rounded bg-lime-500/15 px-1 py-0.5 text-[10px] font-semibold leading-none text-lime-700 dark:bg-lime-400/15 dark:text-lime-300">
                      {t.latestBadge}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
        </div>
      </section>
    </>
  )
}
