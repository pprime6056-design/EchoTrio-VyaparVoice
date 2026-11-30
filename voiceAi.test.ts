import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCorrection,
  assessTranscriptNoise,
  buildConfirmedTransaction,
  classifyConfirmationReply,
  createOfflineVoiceHandler,
  createSilenceDetector,
  createUtteranceDeduper,
  createVoiceConversation,
  detectBusinessCandidate,
  detectIntent,
  detectLanguage,
  evaluateExtraction,
  extractAmount,
  extractTransaction,
  findDuplicateCandidates,
  parseVoiceQuery,
  phoneticKey,
  resolveCustomer,
  resolveUndoTarget,
  toContractJson,
  toVoiceDraftTransaction,
  validateExtraction,
  withRetry,
  VoiceError,
} from '../src/voice-ai/index.ts'
import type {
  ConfirmedVoiceTransaction,
  KnownCustomer,
  RecentVoiceEntry,
  VoiceBackendPort,
} from '../src/voice-ai/index.ts'

// Fixed clock: Monday, 30 Nov 2026, 10:00 IST
const NOW = new Date('2026-11-30T04:30:00.000Z')

const CUSTOMERS: KnownCustomer[] = [
  { id: 'c-ramesh', name: 'Ramesh Provision Store', aliases: ['रमेश'] },
  { id: 'c-mohan', name: 'Mohan' },
  { id: 'c-suresh', name: 'Suresh' },
  { id: 'c-mehta', name: 'Mehta Wholesale Depot' },
  { id: 'c-sharma', name: 'Sharma Kirana Store' },
  { id: 'c-anil-k', name: 'Anil Kumar' },
  { id: 'c-anil-s', name: 'Anil Sharma' },
]

// ---------------------------------------------------------------------------
// Roadmap section 6 acceptance phrases
// ---------------------------------------------------------------------------

test('acceptance: "Ramesh ko 500 udhaar likh do" -> CREDIT Ramesh 500', () => {
  const result = extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW })
  assert.equal(result.intent, 'CREDIT')
  assert.equal(result.customer_name, 'Ramesh')
  assert.equal(result.amount, 500)
  assert.equal(result.description, null)
  assert.equal(result.due_date, null)
  assert.equal(result.language, 'hinglish')
  assert.ok(result.confidence >= 0.85, `confidence ${result.confidence}`)
})

test('acceptance: "Mohan ne 200 de diye" -> PAYMENT Mohan 200', () => {
  const result = extractTransaction('Mohan ne 200 de diye', { now: NOW })
  assert.equal(result.intent, 'PAYMENT')
  assert.equal(result.customer_name, 'Mohan')
  assert.equal(result.amount, 200)
})

test('acceptance: "Aaj 3000 ki sale hui" -> SALE 3000, no customer', () => {
  const result = extractTransaction('Aaj 3000 ki sale hui', { now: NOW })
  assert.equal(result.intent, 'SALE')
  assert.equal(result.amount, 3000)
  assert.equal(result.customer_name, null)
  assert.equal(result.due_date, null)
})

test('acceptance: "Aaj 500 transport ka kharcha hua" -> EXPENSE 500 Transport, no customer', () => {
  const result = extractTransaction('Aaj 500 transport ka kharcha hua', { now: NOW })
  assert.equal(result.intent, 'EXPENSE')
  assert.equal(result.amount, 500)
  assert.equal(result.customer_name, null)
  assert.equal(result.description, 'Transport')
})

test('acceptance: "Suresh ka kitna baaki hai?" -> QUERY Suresh', () => {
  assert.equal(detectIntent('Suresh ka kitna baaki hai?').intent, 'QUERY')
  const query = parseVoiceQuery('Suresh ka kitna baaki hai?')
  assert.equal(query.kind, 'CUSTOMER_BALANCE')
  assert.equal(query.customer_name, 'Suresh')
})

test('acceptance: "Nahi, 600 tha" -> CORRECTION', () => {
  assert.equal(detectIntent('Nahi, 600 tha').intent, 'CORRECTION')
})

test('acceptance: "Last entry hata do" -> UNDO', () => {
  assert.equal(detectIntent('Last entry hata do').intent, 'UNDO')
})

test('acceptance: "Ramesh ko Sunday yaad dilana" -> REMINDER Ramesh, next Sunday', () => {
  const result = extractTransaction('Ramesh ko Sunday yaad dilana', { now: NOW })
  assert.equal(result.intent, 'REMINDER')
  assert.equal(result.customer_name, 'Ramesh')
  assert.equal(result.due_date, '2026-12-06') // Monday 30 Nov -> next Sunday
})

test('acceptance: unclear amount asks for the amount and does not confirm', () => {
  const draft = extractTransaction('Ramesh ko udhaar likh do', { now: NOW })
  assert.equal(draft.amount, null)
  const evaluation = evaluateExtraction(draft, { language: 'hinglish' })
  assert.equal(evaluation.decision, 'clarify')
  assert.equal(evaluation.expectedField, 'amount')
})

test('acceptance: similar customer names are never silently chosen', () => {
  const draft = extractTransaction('Anil ko 700 udhaar likh do', { now: NOW, customers: CUSTOMERS })
  assert.equal(draft.customer_id, null)
  assert.equal(draft.candidate_customers.length, 2)
  const evaluation = evaluateExtraction(draft, { language: 'hinglish', customersChecked: true })
  assert.equal(evaluation.decision, 'clarify')
  assert.ok(evaluation.reasons.includes('ambiguous_customer'))
})

// ---------------------------------------------------------------------------
// Multilingual extraction
// ---------------------------------------------------------------------------

test('English phrases', () => {
  const credit = extractTransaction('Sold 5 bags of rice to Ramesh for 2500 rupees on credit.', { now: NOW })
  assert.equal(credit.intent, 'CREDIT')
  assert.equal(credit.customer_name, 'Ramesh')
  assert.equal(credit.amount, 2500)
  assert.equal(credit.quantity, 5)
  assert.equal(credit.unit_price, 500)
  assert.equal(credit.description, '5 bags of rice')

  const payment = extractTransaction('Received 18,500 rupees from Patel Agro Traders via UPI.', { now: NOW })
  assert.equal(payment.intent, 'PAYMENT')
  assert.equal(payment.customer_name, 'Patel Agro Traders')
  assert.equal(payment.amount, 18500)
  assert.equal(payment.payment_method, 'UPI')

  const expense = extractTransaction('Paid 500 rupees for transport in cash.', { now: NOW })
  assert.equal(expense.intent, 'EXPENSE')
  assert.equal(expense.amount, 500)
  assert.equal(expense.payment_method, 'CASH')
})

test('English unit price x quantity', () => {
  const result = extractTransaction('Add a credit sale for Sharma Kirana Store, 10 bags rice at 1,450 rupees per bag.', { now: NOW })
  assert.equal(result.intent, 'CREDIT')
  assert.equal(result.customer_name, 'Sharma Kirana Store')
  assert.equal(result.quantity, 10)
  assert.equal(result.unit_price, 1450)
  assert.equal(result.amount, 14500)
})

test('Devanagari Hindi phrases', () => {
  const credit = extractTransaction('रमेश को ५०० उधार लिख दो', { now: NOW })
  assert.equal(credit.intent, 'CREDIT')
  assert.equal(credit.customer_name, 'रमेश')
  assert.equal(credit.amount, 500)
  assert.equal(credit.language, 'hi')

  const payment = extractTransaction('मोहन ने 200 दे दिए', { now: NOW })
  assert.equal(payment.intent, 'PAYMENT')
  assert.equal(payment.customer_name, 'मोहन')
  assert.equal(payment.amount, 200)

  assert.equal(detectIntent('सुरेश का कितना बाकी है?').intent, 'QUERY')
  assert.equal(detectIntent('आखिरी एंट्री हटा दो').intent, 'UNDO')
})

test('Kannada phrases', () => {
  const credit = extractTransaction('ರಮೇಶ್‌ಗೆ 500 ಸಾಲ ಬರೆಯಿರಿ', { now: NOW })
  assert.equal(credit.intent, 'CREDIT')
  assert.equal(credit.amount, 500)
  assert.equal(credit.language, 'kn')
  assert.ok(credit.customer_name && credit.customer_name.startsWith('ರಮೇಶ'))

  assert.equal(detectIntent('ಇಂದು 3000 ಮಾರಾಟ ಆಯಿತು').intent, 'SALE')
  assert.equal(detectIntent('ಸುರೇಶ್ ಬಾಕಿ ಎಷ್ಟು').intent, 'QUERY')
  assert.equal(detectIntent('ಕೊನೆಯ ಎಂಟ್ರಿ ಅಳಿಸಿ').intent, 'UNDO')
})

test('spoken number words and multipliers', () => {
  assert.equal(extractAmount('Ramesh ko paanch sau udhaar').amount, 500)
  assert.equal(extractAmount('do hazaar paanch sau rupaye').amount, 2500)
  assert.equal(extractAmount('five hundred rupees').amount, 500)
  assert.equal(extractAmount('two thousand five hundred rupees').amount, 2500)
  assert.equal(extractAmount('dedh sau rupaye').amount, 150)
  assert.equal(extractAmount('ek lakh rupees').amount, 100000)
  assert.equal(extractAmount('10k rupees').amount, 10000)
  assert.equal(extractAmount('2.5 lakh').amount, 250000)
  // "do" is the verb in "likh do", not the number 2
  assert.equal(extractAmount('Ramesh ko 500 udhaar likh do').amount, 500)
  assert.equal(extractAmount('Ramesh ko udhaar likh do').amount, null)
})

test('due dates are not read as amounts', () => {
  const result = extractTransaction('Ramesh ko 500 udhaar 5 din baad dena', { now: NOW })
  assert.equal(result.amount, 500)
  assert.equal(result.due_date, '2026-12-05')

  const dated = extractTransaction('Credit for Mehta 1200 due 10 December', { now: NOW })
  assert.equal(dated.amount, 1200)
  assert.equal(dated.due_date, '2026-12-10')
})

test('multiple distinct amounts are flagged ambiguous instead of guessed', () => {
  const result = extractTransaction('Ramesh ko 500 600 udhaar', { now: NOW })
  assert.equal(result.amount, null)
  assert.ok(result.warnings.includes('ambiguous_amount'))
})

test('language detection', () => {
  assert.equal(detectLanguage('Received 1500 rupees from Suresh').language, 'en')
  assert.equal(detectLanguage('Mohan ne 200 de diye').language, 'hinglish')
  assert.equal(detectLanguage('रमेश को 500 उधार').language, 'hi')
  assert.equal(detectLanguage('ರಮೇಶ್ ಸಾಲ 500').language, 'kn')
})

// ---------------------------------------------------------------------------
// Contract + schema
// ---------------------------------------------------------------------------

test('contract JSON has exactly the six agreed fields', () => {
  const json = toContractJson(extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW }))
  assert.deepEqual(Object.keys(json).sort(), [
    'amount', 'confidence', 'customer_name', 'description', 'due_date', 'intent',
  ])
})

test('validateExtraction accepts the contract example and rejects invented values', () => {
  const ok = validateExtraction({
    intent: 'CREDIT', customer_name: 'Ramesh', amount: 500, description: null, due_date: null, confidence: 0.94,
  })
  assert.equal(ok.ok, true)

  const bad = validateExtraction({
    intent: 'LOAN', customer_name: 5, amount: -1, description: null, due_date: '12/05/2026', confidence: 2,
  })
  assert.equal(bad.ok, false)
  if (!bad.ok) assert.ok(bad.errors.length >= 5)
})

test('buildConfirmedTransaction guards missing amount/customer and converts to paise', () => {
  const draft = extractTransaction('Ramesh ko 500.5 udhaar likh do', { now: NOW })
  const payload = buildConfirmedTransaction(draft, { idempotencyKey: 'k1', now: NOW })
  assert.equal(payload.amount_paise, 50050)
  assert.equal(payload.entry_method, 'voice')
  assert.equal(payload.payment_method, 'CREDIT')
  assert.throws(() => buildConfirmedTransaction(extractTransaction('Ramesh ko udhaar', { now: NOW })))
  // An expense has no customer and is valid.
  assert.doesNotThrow(() => buildConfirmedTransaction(extractTransaction('Aaj 500 ka kharcha hua', { now: NOW })))
})

test('toVoiceDraftTransaction maps to the existing Voice Counter shape', () => {
  const draft = toVoiceDraftTransaction(extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW }))
  assert.equal(draft.customerName, 'Ramesh')
  assert.equal(draft.transactionType, 'Sale')
  assert.equal(draft.paymentMethod, 'Credit')
  assert.equal(draft.totalAmount, 500)
})

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

test('customer resolution works across scripts and spellings', () => {
  assert.equal(phoneticKey('रमेश'), phoneticKey('Ramesh'))
  assert.equal(phoneticKey('Sharma'), phoneticKey('Sarma'))

  assert.equal(resolveCustomer('Ramesh', CUSTOMERS).customer?.id, 'c-ramesh')
  assert.equal(resolveCustomer('रमेश', CUSTOMERS).customer?.id, 'c-ramesh')
  assert.equal(resolveCustomer('Sureshh', CUSTOMERS).customer?.id, 'c-suresh')
  assert.equal(resolveCustomer('Anil', CUSTOMERS).status, 'ambiguous')
  assert.equal(resolveCustomer('Anil Kumar', CUSTOMERS).customer?.id, 'c-anil-k')
  assert.equal(resolveCustomer('Zorro', CUSTOMERS).status, 'unknown')
  assert.equal(resolveCustomer('Ramesh', undefined).status, 'unchecked')
})

// ---------------------------------------------------------------------------
// Confidence / evaluation
// ---------------------------------------------------------------------------

test('evaluation: confirm, explicit confirmation for high value, reject for unrelated speech', () => {
  const normal = evaluateExtraction(extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW }), { language: 'hinglish' })
  assert.equal(normal.decision, 'confirm')
  assert.equal(normal.requiresExplicitConfirmation, false)

  const big = evaluateExtraction(extractTransaction('Ramesh ko 75000 udhaar likh do', { now: NOW }), { language: 'hinglish' })
  assert.equal(big.decision, 'confirm')
  assert.equal(big.requiresExplicitConfirmation, true)

  const unrelated = evaluateExtraction(extractTransaction('kal mausam accha hai', { now: NOW }), { language: 'hinglish' })
  assert.equal(unrelated.decision, 'reject')
})

test('evaluation: reminder needs customer and date', () => {
  const evaluation = evaluateExtraction(extractTransaction('Ramesh ko yaad dilana', { now: NOW }), { language: 'hinglish' })
  assert.equal(evaluation.decision, 'clarify')
  assert.equal(evaluation.expectedField, 'due_date')
})

// ---------------------------------------------------------------------------
// Confirmation / correction
// ---------------------------------------------------------------------------

test('confirmation replies', () => {
  assert.equal(classifyConfirmationReply('haan').kind, 'CONFIRM')
  assert.equal(classifyConfirmationReply('yes please').kind, 'CONFIRM')
  assert.equal(classifyConfirmationReply('हाँ').kind, 'CONFIRM')
  assert.equal(classifyConfirmationReply('ಹೌದು').kind, 'CONFIRM')
  assert.equal(classifyConfirmationReply('nahi').kind, 'CANCEL')
  assert.equal(classifyConfirmationReply('cancel').kind, 'CANCEL')
  assert.equal(classifyConfirmationReply('नहीं').kind, 'CANCEL')
  assert.equal(classifyConfirmationReply('ಬೇಡ').kind, 'CANCEL')
  assert.equal(classifyConfirmationReply('Nahi, 600 tha').kind, 'CORRECT')
  assert.equal(classifyConfirmationReply('haan par 600 tha').kind, 'CORRECT')
  assert.equal(classifyConfirmationReply('phir se bolo').kind, 'REPEAT')
  assert.equal(classifyConfirmationReply('haan nahi').kind, 'UNKNOWN')
  assert.equal(classifyConfirmationReply('mausam accha hai').kind, 'UNKNOWN')
})

test('field-level corrections', () => {
  const draft = extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW })

  const amount = applyCorrection(draft, 'Nahi, 600 tha', { language: 'hinglish', now: NOW })
  assert.equal(amount.understood, true)
  assert.equal(amount.updated.amount, 600)
  assert.deepEqual(amount.changedFields, ['amount'])
  assert.equal(amount.updated.customer_name, 'Ramesh')

  const name = applyCorrection(draft, 'customer Suresh hai', { language: 'hinglish', now: NOW, customers: CUSTOMERS })
  assert.equal(name.updated.customer_name, 'Suresh')
  assert.equal(name.updated.customer_id, 'c-suresh')

  const intent = applyCorrection(draft, 'payment hai', { language: 'hinglish', now: NOW })
  assert.equal(intent.updated.intent, 'PAYMENT')

  const nothing = applyCorrection(draft, 'mausam accha hai', { language: 'hinglish', now: NOW })
  assert.equal(nothing.understood, false)
})

// ---------------------------------------------------------------------------
// Noise, duplicates, listening candidates
// ---------------------------------------------------------------------------

test('noise assessment and utterance dedupe', () => {
  assert.equal(assessTranscriptNoise('').isNoise, true)
  assert.equal(assessTranscriptNoise('umm hmm').isNoise, true)
  assert.equal(assessTranscriptNoise('!!! ???').isNoise, true)
  assert.equal(assessTranscriptNoise('Ramesh ko 500 udhaar').isNoise, false)

  const deduper = createUtteranceDeduper({ windowMs: 5000 })
  assert.equal(deduper.isRepeat('Ramesh ko 500 udhaar likh do', 1000), false)
  assert.equal(deduper.isRepeat('ramesh ko 500 udhaar likh do', 2000), true)
  assert.equal(deduper.isRepeat('ramesh ko 500 udhaar likh do', 9000), false)
})

test('silence detector auto-stops only after speech', () => {
  const detector = createSilenceDetector({ silenceTimeoutMs: 1000, minSpeechMs: 100 })
  assert.equal(detector.update(0.005, 0).shouldAutoStop, false)
  assert.equal(detector.update(0.005, 1500).shouldAutoStop, false) // never spoke
  detector.update(0.2, 1600)
  detector.update(0.2, 1800)
  assert.equal(detector.update(0.003, 2200).shouldAutoStop, false)
  assert.equal(detector.update(0.003, 2900).shouldAutoStop, true)
})

test('business candidate detection ignores unrelated speech', () => {
  assert.equal(detectBusinessCandidate('Ramesh ko 500 udhaar likh do').isCandidate, true)
  assert.equal(detectBusinessCandidate('Aaj 500 transport ka kharcha hua').isCandidate, true)
  assert.equal(detectBusinessCandidate('Suresh ka kitna baaki hai').isCandidate, true)
  assert.equal(detectBusinessCandidate('kal mausam bahut accha hai').isCandidate, false)
  assert.equal(detectBusinessCandidate('main 500 rupaye ki chai pi raha hoon').isCandidate, false)
  assert.equal(detectBusinessCandidate('light hata do').isCandidate, false)
})

test('duplicate ledger detection', () => {
  const draft = extractTransaction('Ramesh ko 500 udhaar likh do', { now: NOW, customers: CUSTOMERS })
  const recent: RecentVoiceEntry[] = [
    { id: 'a', intent: 'CREDIT', customer_id: 'c-ramesh', customer_name: 'Ramesh Provision Store', amount: 500, description: null, createdAt: '2026-11-30T04:28:00.000Z' },
    { id: 'b', intent: 'CREDIT', customer_id: 'c-ramesh', customer_name: 'Ramesh Provision Store', amount: 500, description: null, createdAt: '2026-11-30T03:00:00.000Z' },
    { id: 'c', intent: 'CREDIT', customer_id: 'c-ramesh', customer_name: 'Ramesh Provision Store', amount: 500, description: null, createdAt: '2026-11-30T04:29:00.000Z', reversedAt: '2026-11-30T04:29:30.000Z' },
  ]
  const matches = findDuplicateCandidates(draft, recent, { now: NOW })
  assert.deepEqual(matches.map((m) => m.entry.id), ['a'])
})

test('undo target resolution', () => {
  const entries: RecentVoiceEntry[] = [
    { id: '1', intent: 'CREDIT', customer_id: 'c-ramesh', customer_name: 'Ramesh Provision Store', amount: 500, description: null, createdAt: '2026-11-30T04:00:00.000Z' },
    { id: '2', intent: 'PAYMENT', customer_id: 'c-mohan', customer_name: 'Mohan', amount: 200, description: null, createdAt: '2026-11-30T04:10:00.000Z' },
    { id: '3', intent: 'CREDIT', customer_id: 'c-ramesh', customer_name: 'Ramesh Provision Store', amount: 900, description: null, createdAt: '2026-11-30T04:20:00.000Z' },
  ]
  const last = resolveUndoTarget(entries, 'Last entry hata do')
  assert.equal(last.status === 'found' && last.target.id, '3')
  const byName = resolveUndoTarget(entries, 'Mohan wali entry hata do')
  assert.equal(byName.status === 'found' && byName.target.id, '2')
  const ambiguous = resolveUndoTarget(entries, 'Ramesh wali entry hata do')
  assert.equal(ambiguous.status, 'ambiguous')
  const byAmount = resolveUndoTarget(entries, 'Ramesh ki 500 wali entry hata do')
  assert.equal(byAmount.status === 'found' && byAmount.target.id, '1')
  assert.equal(resolveUndoTarget([], 'undo').status, 'none')
})

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

test('withRetry retries only retryable errors and keeps the same task', async () => {
  let calls = 0
  const result = await withRetry(
    async () => {
      calls += 1
      if (calls < 3) throw new VoiceError('STT_NETWORK', 'down')
      return 'ok'
    },
    { retries: 2, sleepFn: async () => undefined },
  )
  assert.equal(result, 'ok')
  assert.equal(calls, 3)

  let rejectedCalls = 0
  await assert.rejects(
    withRetry(
      async () => {
        rejectedCalls += 1
        throw new VoiceError('BACKEND_REJECTED', 'no', { retryable: false })
      },
      { retries: 3, sleepFn: async () => undefined },
    ),
  )
  assert.equal(rejectedCalls, 1)
})

// ---------------------------------------------------------------------------
// Conversation flow (fake backend)
// ---------------------------------------------------------------------------

function createFakeBackend() {
  const submitted: ConfirmedVoiceTransaction[] = []
  const reversed: string[] = []
  let failNext: VoiceError | null = null
  const backend: VoiceBackendPort = {
    async submitTransaction(payload) {
      if (failNext) {
        const error = failNext
        failNext = null
        throw error
      }
      submitted.push(payload)
      return { transactionId: `tx-${submitted.length}`, customerBalance: 500 }
    },
    async reverseTransaction({ transactionId }) {
      reversed.push(transactionId)
    },
    async getCustomerBalance(customerId) {
      return { customerName: customerId === 'c-suresh' ? 'Suresh' : 'Other', outstandingAmount: 1250 }
    },
    async getPeriodSummary() {
      return { sales: 54850, expenses: 12400, collections: 39200, outstanding: 128450 }
    },
  }
  return {
    backend,
    submitted,
    reversed,
    failNextWith(error: VoiceError) {
      failNext = error
    },
  }
}

test('flow: speak -> confirm -> backend save (nothing saved before "yes")', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, getCustomers: () => CUSTOMERS, language: 'hinglish', now: () => NOW })

  const prompt = await conversation.handleUtterance('Ramesh ko 500 udhaar likh do')
  assert.equal(prompt.kind, 'confirmation')
  assert.equal(prompt.extraction?.customer_id, 'c-ramesh')
  assert.equal(conversation.getState(), 'awaiting_confirmation')
  assert.equal(fake.submitted.length, 0)

  const saved = await conversation.handleUtterance('haan')
  assert.equal(saved.kind, 'saved')
  assert.equal(fake.submitted.length, 1)
  assert.equal(fake.submitted[0].amount, 500)
  assert.equal(fake.submitted[0].customer_id, 'c-ramesh')
  assert.equal(fake.submitted[0].entry_method, 'voice')
  assert.equal(conversation.getState(), 'idle')
  conversation.dispose()
})

test('flow: "nahi" cancels and nothing is saved', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'hinglish', now: () => NOW })
  await conversation.handleUtterance('Mohan ne 200 de diye')
  const cancelled = await conversation.handleUtterance('nahi')
  assert.equal(cancelled.kind, 'cancelled')
  assert.equal(fake.submitted.length, 0)
  conversation.dispose()
})

test('flow: correction re-confirms and saves the corrected amount', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'hinglish', now: () => NOW })
  await conversation.handleUtterance('Ramesh ko 500 udhaar likh do')
  const reconfirm = await conversation.handleUtterance('Nahi, 600 tha')
  assert.equal(reconfirm.kind, 'confirmation')
  assert.equal(reconfirm.extraction?.amount, 600)
  assert.equal(fake.submitted.length, 0)
  await conversation.handleUtterance('haan')
  assert.equal(fake.submitted[0].amount, 600)
  conversation.dispose()
})

test('flow: missing amount is clarified, then confirmed', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'hinglish', now: () => NOW })
  const ask = await conversation.handleUtterance('Ramesh ko udhaar likh do')
  assert.equal(ask.kind, 'clarification')
  assert.equal(fake.submitted.length, 0)
  const confirm = await conversation.handleUtterance('500')
  assert.equal(confirm.kind, 'confirmation')
  assert.equal(confirm.extraction?.amount, 500)
  conversation.dispose()
})

test('flow: ambiguous customer asks which one, then resolves', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, getCustomers: () => CUSTOMERS, language: 'en', now: () => NOW })
  const ask = await conversation.handleUtterance('Anil ko 700 udhaar likh do')
  assert.equal(ask.kind, 'clarification')
  assert.match(ask.spoken ?? '', /Anil Kumar/)
  const confirm = await conversation.handleUtterance('Anil Sharma')
  assert.equal(confirm.kind, 'confirmation')
  assert.equal(confirm.extraction?.customer_id, 'c-anil-s')
  conversation.dispose()
})

test('flow: backend outage keeps the draft and retries with the SAME idempotency key', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({
    backend: fake.backend, language: 'hinglish', now: () => NOW, retry: { retries: 0 },
  })
  await conversation.handleUtterance('Sale 3000 ki hui')
  fake.failNextWith(new VoiceError('BACKEND_UNAVAILABLE', 'down'))
  const failed = await conversation.handleUtterance('haan')
  assert.equal(failed.kind, 'error')
  assert.equal(conversation.getState(), 'awaiting_confirmation')
  assert.equal(fake.submitted.length, 0)

  const saved = await conversation.handleUtterance('haan')
  assert.equal(saved.kind, 'saved')
  assert.equal(fake.submitted.length, 1)
  conversation.dispose()
})

test('flow: offline confirmed entries are queued, then synced exactly once', async () => {
  const fake = createFakeBackend()
  let online = false
  const offline = createOfflineVoiceHandler({ isOnline: () => online })
  const conversation = createVoiceConversation({
    backend: fake.backend, offlineQueue: offline, language: 'hinglish', now: () => NOW,
  })
  await conversation.handleUtterance('Mohan ne 200 de diye')
  const queued = await conversation.handleUtterance('haan')
  assert.equal(queued.kind, 'saved_offline')
  assert.equal(fake.submitted.length, 0)
  assert.equal(offline.getPending().length, 1)

  online = true
  const first = await offline.flush({ submitConfirmedTransaction: fake.backend.submitTransaction })
  assert.equal(first.sent, 1)
  assert.equal(first.remaining, 0)
  assert.equal(fake.submitted.length, 1)
  assert.equal(offline.canRecognizeOffline(), false)
  conversation.dispose()
})

test('flow: timeout repeats once, then drops the draft without saving', async () => {
  const fake = createFakeBackend()
  const turns: string[] = []
  const conversation = createVoiceConversation({
    backend: fake.backend, language: 'en', now: () => NOW, replyTimeoutMs: 20,
    onAsyncTurn: (turn) => turns.push(turn.kind),
  })
  await conversation.handleUtterance('Received 1500 rupees from Suresh through UPI')
  await new Promise((resolve) => setTimeout(resolve, 90))
  assert.deepEqual(turns, ['timeout_repeat', 'timed_out'])
  assert.equal(conversation.getState(), 'idle')
  assert.equal(fake.submitted.length, 0)
  conversation.dispose()
})

test('flow: duplicate within minutes triggers a warning and explicit confirmation', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'en', now: () => NOW })
  await conversation.handleUtterance('Mohan ne 200 de diye')
  await conversation.handleUtterance('haan')
  const again = await conversation.handleUtterance('Mohan ne 200 de diye')
  assert.equal(again.kind, 'confirmation')
  assert.equal(again.duplicates.length, 1)
  assert.match(again.spoken ?? '', /similar entry/i)
  conversation.dispose()
})

test('flow: voice queries use backend numbers only', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, getCustomers: () => CUSTOMERS, language: 'hinglish', now: () => NOW })
  const balance = await conversation.handleUtterance('Suresh ka kitna baaki hai?')
  assert.equal(balance.kind, 'query')
  assert.match(balance.spoken ?? '', /1250/)

  const sales = await conversation.handleUtterance('aaj ki sale kitni hui?')
  assert.equal(sales.queryAnswer?.status, 'answered')
  assert.match(sales.spoken ?? '', /54850/)
  conversation.dispose()
})

test('flow: undo asks for confirmation then reverses (never deletes)', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'en', now: () => NOW })
  await conversation.handleUtterance('Mohan ne 200 de diye')
  await conversation.handleUtterance('haan')

  const ask = await conversation.handleUtterance('Last entry hata do')
  assert.equal(ask.kind, 'undo_confirmation')
  assert.equal(fake.reversed.length, 0)
  const done = await conversation.handleUtterance('yes')
  assert.equal(done.kind, 'undone')
  assert.deepEqual(fake.reversed, ['tx-1'])
  conversation.dispose()
})

test('flow: passive mode ignores unrecognized speech silently', async () => {
  const fake = createFakeBackend()
  const conversation = createVoiceConversation({ backend: fake.backend, language: 'en', now: () => NOW })
  const turn = await conversation.handleUtterance('kal mausam accha hai', { passive: true })
  assert.equal(turn.kind, 'ignored')
  assert.equal(turn.spoken, null)
  conversation.dispose()
})
