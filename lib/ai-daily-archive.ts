export type AiDailyArchiveItem = {
  slug: string
  date: string
  title: string
  primaryTag?: string
  isLatest?: boolean
}

export type AiDailyArchiveMonthGroup = {
  yearMonth: string
  year: string
  month: number
  items: AiDailyArchiveItem[]
}

export type AiDailyArchiveYearGroup = {
  year: string
  totalCount: number
  months: AiDailyArchiveMonthGroup[]
}

export type AiDailyArchiveTree = {
  currentYear: string
  currentYearMonth: string
  currentMonthItems: AiDailyArchiveItem[]
  pastMonthsInCurrentYear: AiDailyArchiveMonthGroup[]
  pastYears: AiDailyArchiveYearGroup[]
  otherItems: AiDailyArchiveItem[]
}

const DATE_PREFIX_RE = /^(\d{4})-(\d{2})/

/**
 * Group AI Daily issues into current month (flat), earlier months in the
 * current year (collapsed by month), and earlier years (collapsed by year -> month).
 */
export function buildAiDailyArchiveTree(
  items: AiDailyArchiveItem[],
  currentDate: string
): AiDailyArchiveTree {
  const currentMatch = currentDate.match(DATE_PREFIX_RE)
  const currentYear = currentMatch?.[1] ?? currentDate.slice(0, 4)
  const currentYearMonth = currentMatch
    ? `${currentMatch[1]}-${currentMatch[2]}`
    : currentDate.slice(0, 7)

  const currentMonthItems: AiDailyArchiveItem[] = []
  const pastMonthsMap = new Map<string, AiDailyArchiveMonthGroup>()
  const pastYearsMap = new Map<string, Map<string, AiDailyArchiveMonthGroup>>()
  const otherItems: AiDailyArchiveItem[] = []

  for (const item of items) {
    const match = item.date.match(DATE_PREFIX_RE)
    if (!match) {
      otherItems.push(item)
      continue
    }

    const year = match[1]
    const month = Number(match[2])
    const yearMonth = `${year}-${match[2]}`

    if (yearMonth >= currentYearMonth) {
      currentMonthItems.push(item)
      continue
    }

    if (year === currentYear) {
      let group = pastMonthsMap.get(yearMonth)
      if (!group) {
        group = { yearMonth, year, month, items: [] }
        pastMonthsMap.set(yearMonth, group)
      }
      group.items.push(item)
      continue
    }

    let yearMonths = pastYearsMap.get(year)
    if (!yearMonths) {
      yearMonths = new Map<string, AiDailyArchiveMonthGroup>()
      pastYearsMap.set(year, yearMonths)
    }
    let monthGroup = yearMonths.get(yearMonth)
    if (!monthGroup) {
      monthGroup = { yearMonth, year, month, items: [] }
      yearMonths.set(yearMonth, monthGroup)
    }
    monthGroup.items.push(item)
  }

  const pastMonthsInCurrentYear = Array.from(pastMonthsMap.values()).sort(
    (a, b) => b.yearMonth.localeCompare(a.yearMonth)
  )

  const pastYears: AiDailyArchiveYearGroup[] = Array.from(
    pastYearsMap.entries()
  )
    .sort(([yearA], [yearB]) => yearB.localeCompare(yearA))
    .map(([year, monthsMap]) => {
      const months = Array.from(monthsMap.values()).sort((a, b) =>
        b.yearMonth.localeCompare(a.yearMonth)
      )
      const totalCount = months.reduce((sum, m) => sum + m.items.length, 0)
      return { year, totalCount, months }
    })

  return {
    currentYear,
    currentYearMonth,
    currentMonthItems,
    pastMonthsInCurrentYear,
    pastYears,
    otherItems,
  }
}

/**
 * Determine which collapsed year/month containers must open by default so the
 * currently viewed issue (including historical issues or month/year transitions) is visible.
 */
export function getInitialExpandedKeys(
  tree: AiDailyArchiveTree,
  activeSlug: string
): { expandedYears: Set<string>; expandedMonths: Set<string> } {
  const expandedYears = new Set<string>()
  const expandedMonths = new Set<string>()

  for (const monthGroup of tree.pastMonthsInCurrentYear) {
    if (monthGroup.items.some((item) => item.slug === activeSlug)) {
      expandedMonths.add(monthGroup.yearMonth)
      return { expandedYears, expandedMonths }
    }
  }

  for (const yearGroup of tree.pastYears) {
    for (const monthGroup of yearGroup.months) {
      if (monthGroup.items.some((item) => item.slug === activeSlug)) {
        expandedYears.add(yearGroup.year)
        expandedMonths.add(monthGroup.yearMonth)
        return { expandedYears, expandedMonths }
      }
    }
  }

  return { expandedYears, expandedMonths }
}

export type AiDailySelectedPeriod =
  | { kind: 'current-month' }
  | { kind: 'past-month'; yearMonth: string }
  | { kind: 'past-year'; year: string; yearMonth: string }
  | { kind: 'other' }

const FULL_DATE_RE = /^\d{4}-(\d{2}-\d{2})$/

/**
 * Determine which horizontal archive period tab should be active by default
 * for the currently viewed issue, falling back to the newest available group.
 */
export function getInitialSelectedPeriod(
  tree: AiDailyArchiveTree,
  activeSlug: string
): AiDailySelectedPeriod {
  if (tree.currentMonthItems.some((item) => item.slug === activeSlug)) {
    return { kind: 'current-month' }
  }

  for (const group of tree.pastMonthsInCurrentYear) {
    if (group.items.some((item) => item.slug === activeSlug)) {
      return { kind: 'past-month', yearMonth: group.yearMonth }
    }
  }

  for (const yearGroup of tree.pastYears) {
    for (const monthGroup of yearGroup.months) {
      if (monthGroup.items.some((item) => item.slug === activeSlug)) {
        return {
          kind: 'past-year',
          year: yearGroup.year,
          yearMonth: monthGroup.yearMonth,
        }
      }
    }
  }

  if (tree.otherItems.some((item) => item.slug === activeSlug)) {
    return { kind: 'other' }
  }

  if (tree.currentMonthItems.length > 0) {
    return { kind: 'current-month' }
  }
  if (tree.pastMonthsInCurrentYear.length > 0) {
    return {
      kind: 'past-month',
      yearMonth: tree.pastMonthsInCurrentYear[0].yearMonth,
    }
  }
  if (tree.pastYears.length > 0 && tree.pastYears[0].months.length > 0) {
    return {
      kind: 'past-year',
      year: tree.pastYears[0].year,
      yearMonth: tree.pastYears[0].months[0].yearMonth,
    }
  }
  return { kind: 'other' }
}

/**
 * Format YYYY-MM-DD as MM-DD for compact horizontal pills; leave non-standard dates intact.
 */
export function formatCompactIssueDate(date: string): string {
  const match = date.match(FULL_DATE_RE)
  return match ? match[1] : date
}
