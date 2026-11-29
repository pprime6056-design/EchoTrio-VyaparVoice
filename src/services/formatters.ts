const inrCurrencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

/**
 * Formats a numeric amount in Indian Rupees using en-IN digit grouping (e.g. ₹1,24,500).
 */
export function formatINR(amount: number): string {
  return inrCurrencyFormatter.format(amount)
}

/**
 * Formats INR amounts deterministically for chart Y-axis ticks (e.g. ₹0, ₹20K, ₹1.2L).
 */
export function formatCompactINR(amount: number): string {
  if (amount === 0) return '₹0'

  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''

  if (abs >= 100000) {
    const lakhs = abs / 100000
    const formatted = Number.isInteger(lakhs) ? lakhs.toString() : lakhs.toFixed(1)
    return `${sign}₹${formatted}L`
  }

  if (abs >= 1000) {
    const thousands = abs / 1000
    const formatted = Number.isInteger(thousands)
      ? thousands.toString()
      : thousands.toFixed(1)
    return `${sign}₹${formatted}K`
  }

  return `${sign}₹${abs}`
}

/**
 * Formats a date using Indian English conventions (e.g. Sunday, 29 Nov 2026).
 */
export function formatDisplayDate(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}
