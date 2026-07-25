import * as admin from 'firebase-admin'

import {
  sendHttpError,
  verifyFirebaseToken,
} from './auth'

import {
  handleCors,
  regionalFunctions,
} from './firebaseRuntime'

export async function onboardOnce<T>(
  existing: T | null,
  create: () => Promise<T>,
): Promise<{
  value: T
  alreadyOnboarded: boolean
}> {
  return existing
    ? {
        value: existing,
        alreadyOnboarded: true,
      }
    : {
        value: await create(),
        alreadyOnboarded: false,
      }
}

export async function onboardUserHandler(
  req: any,
  res: any,
) {
  /*
   * El navegador envía primero una petición OPTIONS.
   * Debe responderse antes de comprobar el token Firebase.
   */
  if (handleCors(req, res)) {
    return
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')

    res.status(405).json({
      error: 'Method not allowed',
    })

    return
  }

  try {
    const token = await verifyFirebaseToken(req)
    const db = admin.firestore()

    const userRef = db
      .collection('users')
      .doc(token.uid)

    const result = await db.runTransaction(
      async (transaction) => {
        const existing =
          await transaction.get(userRef)

        return onboardOnce(
          existing.exists
            ? (existing.data() as object)
            : null,
          async () => {
            const companyRef =
              db.collection('companies').doc()

            const companyId = companyRef.id

            transaction.create(companyRef, {
              name:
                typeof req.body?.name === 'string' &&
                req.body.name.trim()
                  ? req.body.name.trim()
                  : 'Empresa',

              vertical: 'inmobiliarias',
              plan: 'starter',

              settings: {
                timezone: 'Europe/Madrid',
                currency: 'EUR',
              },

              integrations: {
                whatsapp: {
                  enabled: false,
                  phoneNumberId: null,
                },

                googleCalendar: {
                  enabled: false,
                  calendarId: null,
                },
              },

              createdBy: token.uid,

              createdAt:
                admin.firestore.FieldValue.serverTimestamp(),
            })

            const profile = {
              uid: token.uid,
              companyId,
              role: 'owner',

              profile: {
                name: token.name ?? null,
                email: token.email ?? null,
              },

              createdAt:
                admin.firestore.FieldValue.serverTimestamp(),
            }

            transaction.create(
              userRef,
              profile,
            )

            transaction.create(
              companyRef
                .collection('pilot')
                .doc('config'),
              {
                pilotEnabled: false,
                whatsappEnabled: false,
                outboundEnabled: false,
                automaticRepliesEnabled: false,
                aiRepliesEnabled: false,

                updatedAt:
                  admin.firestore.FieldValue.serverTimestamp(),

                updatedBy: token.uid,
              },
            )

            return profile
          },
        )
      },
    )

    res
      .status(
        result.alreadyOnboarded
          ? 200
          : 201,
      )
      .json({
        ...result.value,
        alreadyOnboarded:
          result.alreadyOnboarded,
      })
  } catch (error) {
    sendHttpError(
      res,
      error,
      'onboardUser',
    )
  }
}

export const onboardUser =
  regionalFunctions.https.onRequest(
    onboardUserHandler,
  )
