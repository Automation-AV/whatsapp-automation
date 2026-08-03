import * as admin from 'firebase-admin'
import { createHash, timingSafeEqual } from 'node:crypto'

import type { EmbeddedSignupSessionStore } from './embeddedSignup'

export const EMBEDDED_SIGNUP_SESSIONS_COLLECTION =
  'whatsappEmbeddedSignupSessions'
export const EMBEDDED_SIGNUP_RATE_LIMITS_COLLECTION =
  'whatsappEmbeddedSignupRateLimits'

export class FirestoreEmbeddedSignupSessionStore
implements EmbeddedSignupSessionStore {
  constructor(private readonly db = admin.firestore()) {}

  async companyExists(companyId: string): Promise<boolean> {
    return (await this.db.collection('companies').doc(companyId).get()).exists
  }

  async createSession(
    input: Parameters<EmbeddedSignupSessionStore['createSession']>[0],
  ): Promise<'created' | 'rate_limited' | 'collision'> {
    const sessionRef = this.db
      .collection(EMBEDDED_SIGNUP_SESSIONS_COLLECTION)
      .doc(input.stateHash)
    const rateRef = this.db
      .collection(EMBEDDED_SIGNUP_RATE_LIMITS_COLLECTION)
      .doc(rateLimitDocumentId(input.uid, input.companyId))

    return this.db.runTransaction(async (transaction) => {
      const [sessionSnapshot, rateSnapshot] = await Promise.all([
        transaction.get(sessionRef),
        transaction.get(rateRef),
      ])
      if (sessionSnapshot.exists) return 'collision'

      const rateData = rateSnapshot.data()
      const windowExpiresAtMs = timestampMillis(rateData?.windowExpiresAt)
      const activeWindow = windowExpiresAtMs > input.createdAtMs
      const count = activeWindow && Number.isInteger(rateData?.count)
        ? rateData!.count as number
        : 0
      if (count >= input.rateLimit) return 'rate_limited'

      const timestamp = admin.firestore.Timestamp.fromMillis(input.createdAtMs)
      transaction.set(rateRef, {
        uid: input.uid,
        companyId: input.companyId,
        count: count + 1,
        windowStartedAt: activeWindow
          ? rateData?.windowStartedAt ?? timestamp
          : timestamp,
        windowExpiresAt: activeWindow
          ? rateData?.windowExpiresAt
          : admin.firestore.Timestamp.fromMillis(
            input.createdAtMs + input.rateWindowMs,
          ),
        updatedAt: timestamp,
      })
      transaction.create(sessionRef, {
        stateHash: input.stateHash,
        nonceHash: input.nonceHash,
        uid: input.uid,
        companyId: input.companyId,
        mode: input.mode,
        appId: input.appId,
        configId: input.configId,
        graphApiVersion: input.graphApiVersion,
        status: 'pending',
        createdAt: timestamp,
        expiresAt: admin.firestore.Timestamp.fromMillis(input.expiresAtMs),
      })
      return 'created'
    })
  }

  async claimSession(
    input: Parameters<EmbeddedSignupSessionStore['claimSession']>[0],
  ): ReturnType<EmbeddedSignupSessionStore['claimSession']> {
    const sessionRef = this.db
      .collection(EMBEDDED_SIGNUP_SESSIONS_COLLECTION)
      .doc(input.stateHash)
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef)
      if (!snapshot.exists) return 'invalid'
      const session = snapshot.data()!
      if (
        session.uid !== input.uid
        || session.companyId !== input.companyId
        || session.mode !== input.mode
        || session.stateHash !== input.stateHash
      ) {
        return 'invalid'
      }
      if (timestampMillis(session.expiresAt) <= input.nowMs) {
        transaction.update(sessionRef, {
          status: 'expired',
          expiredAt: admin.firestore.Timestamp.fromMillis(input.nowMs),
        })
        return 'expired'
      }
      if (session.status !== 'pending') return 'used'
      if (!safeHashEquals(session.nonceHash, input.nonceHash)) {
        return 'invalid_nonce'
      }
      transaction.update(sessionRef, {
        status: 'processing',
        attemptHash: input.attemptHash,
        processingAt: admin.firestore.Timestamp.fromMillis(input.nowMs),
      })
      return 'claimed'
    })
  }

  async completeSession(
    input: Parameters<EmbeddedSignupSessionStore['completeSession']>[0],
  ): Promise<boolean> {
    const sessionRef = this.db
      .collection(EMBEDDED_SIGNUP_SESSIONS_COLLECTION)
      .doc(input.stateHash)
    const companyRef = this.db.collection('companies').doc(input.companyId)
    const credentialRef = this.db
      .collection('integrationSecrets')
      .doc(input.companyId)
    return this.db.runTransaction(async (transaction) => {
      const [sessionSnapshot, companySnapshot] = await Promise.all([
        transaction.get(sessionRef),
        transaction.get(companyRef),
      ])
      if (!sessionSnapshot.exists || !companySnapshot.exists) return false
      const session = sessionSnapshot.data()!
      if (
        session.status !== 'processing'
        || session.uid !== input.uid
        || session.companyId !== input.companyId
        || !safeHashEquals(session.attemptHash, input.attemptHash)
      ) {
        return false
      }

      const completedAt = admin.firestore.Timestamp.fromMillis(
        input.completedAtMs,
      )
      const tokenExpiresAt = admin.firestore.Timestamp.fromMillis(
        input.tokenExpiresAtMs,
      )
      transaction.set(credentialRef, {
        whatsapp: { tokenSecretRef: input.tokenSecretRef },
        updatedAt: completedAt,
      }, { merge: true })
      transaction.update(companyRef, {
        'integrations.whatsapp': {
          enabled: true,
          mode: 'coexistence',
          connectionStatus: 'connected',
          wabaId: input.wabaId,
          phoneNumberId: input.phoneNumberId,
          tokenExpiresAt,
          subscribedAt: null,
          permissions: input.permissions,
          lastValidatedAt: completedAt,
          updatedAt: completedAt,
        },
        updatedAt: completedAt,
      })
      transaction.update(sessionRef, {
        status: 'consumed',
        consumedAt: completedAt,
        wabaId: input.wabaId,
        phoneNumberId: input.phoneNumberId,
        permissions: input.permissions,
        tokenExpiresAt,
        attemptHash: admin.firestore.FieldValue.delete(),
      })
      return true
    })
  }

  async failSession(
    input: Parameters<EmbeddedSignupSessionStore['failSession']>[0],
  ): Promise<void> {
    const sessionRef = this.db
      .collection(EMBEDDED_SIGNUP_SESSIONS_COLLECTION)
      .doc(input.stateHash)
    await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(sessionRef)
      if (!snapshot.exists) return
      const session = snapshot.data()!
      if (
        session.status !== 'processing'
        || !safeHashEquals(session.attemptHash, input.attemptHash)
      ) {
        return
      }
      transaction.update(sessionRef, {
        status: 'failed',
        failureCode: safeFailureCode(input.failureCode),
        failedAt: admin.firestore.Timestamp.fromMillis(input.failedAtMs),
        attemptHash: admin.firestore.FieldValue.delete(),
      })
    })
  }
}

function timestampMillis(value: unknown): number {
  return value && typeof (value as {toMillis?: unknown}).toMillis === 'function'
    ? (value as {toMillis: () => number}).toMillis()
    : 0
}

function safeHashEquals(first: unknown, second: string): boolean {
  if (
    typeof first !== 'string'
    || !/^[a-f0-9]{64}$/.test(first)
    || !/^[a-f0-9]{64}$/.test(second)
  ) {
    return false
  }
  return timingSafeEqual(Buffer.from(first, 'hex'), Buffer.from(second, 'hex'))
}

function rateLimitDocumentId(uid: string, companyId: string): string {
  return createHash('sha256')
    .update(`${uid}\0${companyId}`, 'utf8')
    .digest('hex')
}

function safeFailureCode(value: string): string {
  return /^[A-Z][A-Z0-9_]{0,63}$/.test(value) ? value : 'INTERNAL_ERROR'
}
