import type {
  DailyPerformancePoint,
  DashboardPeriod,
  DashboardTransaction,
  PendingPaymentItem,
  SummaryMetric,
} from '../types'

export const DASHBOARD_PERIOD_OPTIONS: ReadonlyArray<{
  value: DashboardPeriod
  label: string
}> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: 'Last 7 Days' },
] as const

/**
 * Illustrative mock metrics for the four financial summary cards.
 */
export const SUMMARY_METRICS_BY_PERIOD: Record<
  DashboardPeriod,
  readonly SummaryMetric[]
> = {
  today: [
    {
      id: 'sales',
      label: "Today's Sales",
      amount: 54850,
      changePercent: 14.2,
      comparisonLabel: 'vs yesterday (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: '28 bills recorded',
    },
    {
      id: 'expenses',
      label: "Today's Expenses",
      amount: 12400,
      changePercent: -6.8,
      comparisonLabel: 'vs yesterday (illustrative)',
      trend: 'down',
      isPositiveGood: false,
      helperText: 'Stock & utility payouts',
    },
    {
      id: 'collections',
      label: 'Collections',
      amount: 39200,
      changePercent: 9.5,
      comparisonLabel: 'vs yesterday (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: 'UPI ₹24,600 · Cash ₹14,600',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Balance',
      amount: 128450,
      changePercent: -3.4,
      comparisonLabel: 'vs last week (illustrative)',
      trend: 'down',
      isPositiveGood: false,
      helperText: 'Across 14 active credit accounts',
    },
  ],
  yesterday: [
    {
      id: 'sales',
      label: "Yesterday's Sales",
      amount: 48030,
      changePercent: 5.1,
      comparisonLabel: 'vs prior day (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: '24 bills recorded',
    },
    {
      id: 'expenses',
      label: "Yesterday's Expenses",
      amount: 13300,
      changePercent: 4.3,
      comparisonLabel: 'vs prior day (illustrative)',
      trend: 'up',
      isPositiveGood: false,
      helperText: 'Freight & packaging supplies',
    },
    {
      id: 'collections',
      label: 'Collections',
      amount: 35800,
      changePercent: 3.8,
      comparisonLabel: 'vs prior day (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: 'UPI ₹21,200 · Cash ₹14,600',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Balance',
      amount: 131900,
      changePercent: 1.2,
      comparisonLabel: 'vs prior day (illustrative)',
      trend: 'up',
      isPositiveGood: false,
      helperText: 'Across 15 active credit accounts',
    },
  ],
  week: [
    {
      id: 'sales',
      label: '7-Day Sales',
      amount: 342600,
      changePercent: 11.6,
      comparisonLabel: 'vs prior week (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: '186 bills across 7 days',
    },
    {
      id: 'expenses',
      label: '7-Day Expenses',
      amount: 96450,
      changePercent: -2.9,
      comparisonLabel: 'vs prior week (illustrative)',
      trend: 'down',
      isPositiveGood: false,
      helperText: 'Wholesale restock & shop rent',
    },
    {
      id: 'collections',
      label: 'Collections',
      amount: 268900,
      changePercent: 15.4,
      comparisonLabel: 'vs prior week (illustrative)',
      trend: 'up',
      isPositiveGood: true,
      helperText: '78% recovery rate this week',
    },
    {
      id: 'outstanding',
      label: 'Outstanding Balance',
      amount: 128450,
      changePercent: -3.4,
      comparisonLabel: 'vs prior week (illustrative)',
      trend: 'down',
      isPositiveGood: false,
      helperText: '4 invoices overdue > 3 days',
    },
  ],
}

/**
 * Illustrative 7-day sales vs expenses data (in INR).
 */
export const SEVEN_DAY_PERFORMANCE: readonly DailyPerformancePoint[] = [
  { day: 'Mon', fullDate: '23 Nov', sales: 42300, expenses: 14800 },
  { day: 'Tue', fullDate: '24 Nov', sales: 38900, expenses: 11200 },
  { day: 'Wed', fullDate: '25 Nov', sales: 51400, expenses: 18500 },
  { day: 'Thu', fullDate: '26 Nov', sales: 46200, expenses: 12900 },
  { day: 'Fri', fullDate: '27 Nov', sales: 56850, expenses: 13350 },
  { day: 'Sat', fullDate: '28 Nov', sales: 52100, expenses: 13300 },
  { day: 'Sun', fullDate: '29 Nov', sales: 54850, expenses: 12400 },
] as const

/**
 * Illustrative recent transactions for the shop daybook preview.
 */
export const RECENT_TRANSACTIONS: readonly DashboardTransaction[] = [
  {
    id: 'VV-2489',
    customerName: 'Sharma Kirana Store',
    type: 'Sale',
    paymentMethod: 'UPI',
    dateTime: '29 Nov, 12:48 PM',
    amount: 14650,
    status: 'Paid',
    periodBucket: 'today',
  },
  {
    id: 'VV-2488',
    customerName: 'Patel Agro Traders',
    type: 'Collection',
    paymentMethod: 'Bank Transfer',
    dateTime: '29 Nov, 11:35 AM',
    amount: 18500,
    status: 'Paid',
    periodBucket: 'today',
  },
  {
    id: 'VV-2487',
    customerName: 'Mehta Wholesale Depot',
    type: 'Sale',
    paymentMethod: 'Credit (Udhar)',
    dateTime: '29 Nov, 10:50 AM',
    amount: 9800,
    status: 'Pending',
    periodBucket: 'today',
  },
  {
    id: 'VV-2486',
    customerName: 'Mahalaxmi Transport',
    type: 'Expense',
    paymentMethod: 'Cash',
    dateTime: '29 Nov, 09:40 AM',
    amount: 3200,
    status: 'Recorded',
    periodBucket: 'today',
  },
  {
    id: 'VV-2485',
    customerName: 'Verma Sweets & Dairy',
    type: 'Sale',
    paymentMethod: 'Cash',
    dateTime: '28 Nov, 07:15 PM',
    amount: 6450,
    status: 'Paid',
    periodBucket: 'yesterday',
  },
  {
    id: 'VV-2484',
    customerName: 'Kulkarni Hardware',
    type: 'Collection',
    paymentMethod: 'UPI',
    dateTime: '28 Nov, 05:22 PM',
    amount: 12000,
    status: 'Paid',
    periodBucket: 'yesterday',
  },
  {
    id: 'VV-2483',
    customerName: 'Shree Packaging Supply',
    type: 'Expense',
    paymentMethod: 'UPI',
    dateTime: '28 Nov, 02:10 PM',
    amount: 4650,
    status: 'Recorded',
    periodBucket: 'yesterday',
  },
  {
    id: 'VV-2482',
    customerName: 'Anand Provision Mart',
    type: 'Sale',
    paymentMethod: 'Credit (Udhar)',
    dateTime: '27 Nov, 06:05 PM',
    amount: 11300,
    status: 'Pending',
    periodBucket: 'earlier',
  },
] as const

/**
 * Illustrative pending party payments requiring follow-up.
 */
export const PENDING_PAYMENTS: readonly PendingPaymentItem[] = [
  {
    id: 'PP-101',
    customerName: 'Ramesh Provision Store',
    phoneLabel: '+91 98204 •••12',
    amount: 34500,
    dueText: 'Overdue by 5 days',
    dueStatus: 'overdue',
    invoiceCount: 2,
  },
  {
    id: 'PP-102',
    customerName: 'Kulkarni Hardware',
    phoneLabel: '+91 97651 •••84',
    amount: 26800,
    dueText: 'Overdue by 2 days',
    dueStatus: 'overdue',
    invoiceCount: 1,
  },
  {
    id: 'PP-103',
    customerName: 'Mehta Wholesale Depot',
    phoneLabel: '+91 98192 •••47',
    amount: 19450,
    dueText: 'Due today',
    dueStatus: 'due_today',
    invoiceCount: 2,
  },
  {
    id: 'PP-104',
    customerName: 'Gupta General Mart',
    phoneLabel: '+91 99301 •••63',
    amount: 15200,
    dueText: 'Due in 3 days',
    dueStatus: 'upcoming',
    invoiceCount: 1,
  },
] as const
