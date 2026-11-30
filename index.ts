/**
 * VyaparVoice voice & AI layer (owner: Komal).
 *
 * Typical wiring (Voice Counter page):
 *
 *   const conversation = createVoiceConversation({ backend, getCustomers, getRecentEntries, language })
 *   const turn = await conversation.handleUtterance(transcript)   // -> show turn.spoken / turn.extraction
 *   ...user says "haan"...                                         // -> backend.submitTransaction(...)
 *
 * The AI layer never writes to the database; confirmed drafts go through `VoiceBackendPort`.
 */

export * from './transactionSchema.ts'
export * from './noiseHandler.ts'
export * from './languageDetection.ts'
export * from './intentDetection.ts'
export * from './transactionExtractor.ts'
export * from './confidenceHandler.ts'
export * from './confirmationHandler.ts'
export * from './correctionHandler.ts'
export * from './duplicateDetector.ts'
export * from './voiceResponse.ts'
export * from './voiceQueries.ts'
export * from './voiceErrorHandler.ts'
export * from './conversationHandler.ts'
export * from './audioCapture.ts'
export * from './speechRecognition.ts'
export * from './speechToText.ts'
export * from './businessListeningMode.ts'
export * from './offlineVoiceHandler.ts'
