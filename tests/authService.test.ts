import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createDemoSession,
  demoAuthService,
  resolvePostAuthRedirect,
} from '../src/services/authService.ts'

test('createDemoSession and demoAuthService create a non-credential in-memory demo session', async () => {
  const fixedDate = new Date('2026-11-29T14:00:00.000Z')
  const direct = createDemoSession(fixedDate)

  assert.equal(direct.mode, 'demo')
  assert.equal(direct.displayName, 'Anand (Demo)')
  assert.equal(direct.shopName, 'Anand General & Kirana Store')
  assert.equal(direct.enteredAt, '2026-11-29T14:00:00.000Z')

  const serviceSession = await demoAuthService.enterDemoWorkspace()
  assert.equal(serviceSession.mode, 'demo')
  assert.ok(serviceSession.displayName.length > 0)

  await assert.doesNotReject(() => demoAuthService.signOut())
})

test('resolvePostAuthRedirect restores valid workspace routes and blocks unsafe/auth paths', () => {
  assert.equal(resolvePostAuthRedirect(null), '/')
  assert.equal(resolvePostAuthRedirect({}), '/')
  assert.equal(resolvePostAuthRedirect({ from: '/customers' }), '/customers')
  assert.equal(
    resolvePostAuthRedirect({ from: '/transactions?tab=all' }),
    '/transactions?tab=all',
  )
  assert.equal(resolvePostAuthRedirect({ from: '/login' }), '/')
  assert.equal(resolvePostAuthRedirect({ from: '/signup' }), '/')
  assert.equal(resolvePostAuthRedirect({ from: '//evil.example' }), '/')
  assert.equal(resolvePostAuthRedirect({ from: 'https://evil.example' }), '/')
})
