import assert from 'node:assert/strict'
import test from 'node:test'
import { processIncomingMessage } from '../src/lib/conversationEngine.ts'

test('the deterministic engine never records a generated reply as sent', () => {
  for (const origin of [undefined, 'internal', 'provider']) {
    const { incomingMessage, automatedReply, thread } = processIncomingMessage({
      companyId: 'company-a',
      channel: 'whatsapp',
      contact: { id: 'contact-a' },
      origin,
      text: 'Hola',
    })
    assert.equal(incomingMessage.origin, origin ?? 'simulated')
    assert.equal(automatedReply.origin, 'simulated')
    assert.equal(automatedReply.status, 'simulated')
    assert.equal(thread.lastText, automatedReply.text)
  }
})
