import axios from 'axios'
import * as admin from 'firebase-admin'
import { getIntegrationSecrets } from './integrationSecrets'

const db = admin.firestore()

export async function createGoogleCalendarEvent(companyId: string, event: any) {
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) throw new Error('Empresa no encontrada')

  const company = companyDoc.data() as any
  const calendarIntegration = company.integrations?.googleCalendar
  const secrets = await getIntegrationSecrets(companyId)
  if (!calendarIntegration?.enabled || !secrets.googleCalendarAccessToken) {
    throw new Error('Integración de Google Calendar no está configurada')
  }

  const calendarId = calendarIntegration.calendarId || 'primary'
  const response = await axios.post(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    event,
    {
      headers: {
        Authorization: `Bearer ${secrets.googleCalendarAccessToken}`,
        'Content-Type': 'application/json'
      }
    }
  )

  await db.collection('companies').doc(companyId).collection('calendarEvents').doc(response.data.id).set({
    ...response.data,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    companyId
  })

  return response.data
}

export async function cancelGoogleCalendarEvent(companyId: string, calendarEventId: string) {
  const companyDoc = await db.collection('companies').doc(companyId).get()
  if (!companyDoc.exists) throw new Error('Empresa no encontrada')

  const company = companyDoc.data() as any
  const calendarIntegration = company.integrations?.googleCalendar
  const secrets = await getIntegrationSecrets(companyId)
  if (!calendarIntegration?.enabled || !secrets.googleCalendarAccessToken) {
    throw new Error('Integración de Google Calendar no está configurada')
  }

  const calendarId = calendarIntegration.calendarId || 'primary'
  await axios.delete(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${calendarEventId}`,
    {
      headers: {
        Authorization: `Bearer ${secrets.googleCalendarAccessToken}`
      }
    }
  )

  await db.collection('companies').doc(companyId).collection('calendarEvents').doc(calendarEventId).update({
    canceledAt: admin.firestore.FieldValue.serverTimestamp(),
    status: 'cancelled'
  })

  return { success: true }
}
