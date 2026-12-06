/**
 * Game calendar helpers: 360-day year (12 months x 30 days).
 */

export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = 360;

const SEASONS = [
  'Winter', 'Winter', 'Spring', 'Summer',
  'Summer', 'Monsoon', 'Monsoon', 'Monsoon',
  'Festive', 'Festive', 'Post-Festive', 'Winter'
];

export function getCalendarInfo(day) {
  const d = Math.max(1, day);
  const zero = d - 1;
  const year = Math.floor(zero / DAYS_PER_YEAR) + 1;
  const dayOfYear = (zero % DAYS_PER_YEAR) + 1;
  const month = Math.floor((dayOfYear - 1) / DAYS_PER_MONTH) + 1;
  const dayOfMonth = ((dayOfYear - 1) % DAYS_PER_MONTH) + 1;
  const quarter = Math.floor((month - 1) / 3) + 1;
  const isWeekEnd = d % 7 === 0;
  const isMonthEnd = dayOfMonth === DAYS_PER_MONTH;
  const isQuarterEnd = dayOfYear % 90 === 0;
  const isBudgetDay = dayOfYear === DAYS_PER_YEAR;
  const isMeetingDay = d % 50 === 0;
  const season = SEASONS[month - 1];

  return {
    day: d,
    year,
    month,
    dayOfMonth,
    dayOfYear,
    quarter,
    season,
    isWeekEnd,
    isMonthEnd,
    isQuarterEnd,
    isBudgetDay,
    isMeetingDay,
    daysUntilMeeting: 50 - (d % 50 === 0 ? 50 : d % 50)
  };
}

export function formatCalendarDate(day) {
  const c = getCalendarInfo(day);
  return `Y${c.year} M${c.month} D${c.dayOfMonth}`;
}
