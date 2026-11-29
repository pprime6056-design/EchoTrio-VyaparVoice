export {
  createDemoSession,
  demoAuthService,
  resolvePostAuthRedirect,
} from './authService'
export {
  createNewCustomerRecord,
  extractIndianMobileDigits,
  formatIndianPhone,
  generateNextCustomerId,
  updateCustomerProfileRecord,
  validateCustomerProfile,
} from './customerProfile'
export {
  createDemoCustomersService,
  demoCustomersService,
} from './customersService'
export {
  createDemoDashboardService,
  demoDashboardService,
} from './dashboardService'
export { formatCompactINR, formatDisplayDate, formatINR } from './formatters'
export {
  areDemoSettingsDefault,
  formatDemoPreviewPhone,
  getLanguageOption,
} from './settings'
export {
  createDemoSettingsService,
  demoSettingsService,
} from './settingsService'
export {
  computeTransactionSummary,
  computeTransactionTypeCounts,
  filterTransactions,
  matchesTransactionPeriod,
  matchesTransactionSearch,
} from './transactions'
export {
  createDemoTransactionsService,
  demoTransactionsService,
} from './transactionsService'
export {
  DEFAULT_FALLBACK_CUSTOMER,
  demoVoiceCounterService,
  extractCustomerName,
  parseVoiceTranscript,
} from './voiceCounterService'
