'use client'

import { clsxm } from '@zolplay/utils'
import Link from 'next/link'
import React from 'react'

import {
  type AiDailyArchiveItem,
  type AiDailyArchiveMonthGroup,
  buildAiDailyArchiveTree,
  getInitialExpandedKeys,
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
  variant,
}: {
  items: AiDailyArchiveItem[]
  activeSlug: string
  activeDate: string
  currentDate: string
  locale?: Locale
  variant: 'desktop' | 'mobile'
}) {
  const t = getMessages(locale).aiDaily
  const navRef = React.useRef<HTMLElement>(null)

  const tree = React.useMemo(
    () => buildAiDailyArchiveTree(items, currentDate),
    [items, currentDate]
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

  // Keep the active archive link visible inside the <nav> scroll box without moving window.scrollY
  React.useEffect(() => {
    if (variant === 'mobile' && !mobileOpen) return
    const nav = navRef.current
    if (!nav) return
    const activeEl = nav.querySelector<HTMLElement>(
      '[data-archive-active="true"]'
    )
    if (!activeEl) return

    const navRect = nav.getBoundingClientRect()
    const linkRect = activeEl.getBoundingClientRect()
    if (linkRect.top < navRect.top + 8 || linkRect.bottom > navRect.bottom - 8) {
      const offsetWithinNav =
        linkRect.top - navRect.top + nav.scrollTop - nav.clientHeight / 2 + linkRect.height / 2
      nav.scrollTop = Math.max(0, offsetWithinNav)
    }
  }, [activeSlug, mobileOpen, variant, expandedMonths, expandedYears])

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

  const renderIssueLink = (item: AiDailyArchiveItem, compact = false) => {
    const isCurrent = item.slug === activeSlug
    const href = localizePath(`/ai/${item.slug}`, locale)

    return (
      <Link
        key={item.slug}
        href={href}
        title={item.title}
        aria-current={isCurrent ? 'page' : undefined}
        data-archive-active={isCurrent ? 'true' : undefined}
        onClick={() => {
          if (variant === 'mobile') {
            setMobileOpen(false)
          }
        }}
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

  const renderMonthGroup = (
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
            {group.items.map((item) => renderIssueLink(item, true))}
          </div>
        )}
      </div>
    )
  }

  const hasGroupedHistory =
    tree.pastMonthsInCurrentYear.length > 0 || tree.pastYears.length > 0
  const currentMonthNum = Number(tree.currentYearMonth.slice(5, 7))

  const treeContent = (
    <>
      {tree.currentMonthItems.length > 0 && (
        <div className="space-y-1.5">
          {hasGroupedHistory && (
            <div className="px-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              {t.archiveCurrentMonthLabel(tree.currentYear, currentMonthNum)}
            </div>
          )}
          {tree.currentMonthItems.map((item) => renderIssueLink(item))}
        </div>
      )}

      {tree.pastMonthsInCurrentYear.length > 0 && (
        <div className="space-y-1.5">
          {tree.pastMonthsInCurrentYear.map((group) =>
            renderMonthGroup(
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
                      renderMonthGroup(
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
          {tree.otherItems.map((item) => renderIssueLink(item))}
        </div>
      )}
    </>
  )

  if (variant === 'mobile') {
    return (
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
            {mobileOpen ? t.archiveMobileToggleClose : t.archiveMobileToggleOpen}
          </span>
        </button>

        {mobileOpen && (
          <div className="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
            <nav
              ref={navRef}
              aria-label={t.mobileArchiveNavAria}
              className="max-h-72 space-y-2 overflow-y-auto pr-1"
            >
              {treeContent}
            </nav>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="shrink-0 rounded-2xl border border-zinc-100 bg-white/80 p-4 shadow-sm dark:border-zinc-700/40 dark:bg-zinc-900/60">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          {t.archiveHeading}
        </h2>
        <span className="text-xs text-zinc-400 dark:text-zinc-500">
          {t.archiveTotal(items.length)}
        </span>
      </div>

      <nav
        ref={navRef}
        aria-label={t.desktopArchiveNavAria}
        className="max-h-60 space-y-2 overflow-y-auto pr-1"
      >
        {treeContent}
      </nav>
    </div>
  )
}
