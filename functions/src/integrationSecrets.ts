interface IntegrationSecrets {
  whatsappAccessToken?: string
  googleCalendarAccessToken?: string
}

export async function getIntegrationSecrets(_companyId: string): Promise<IntegrationSecrets> {
  return {
    whatsappAccessToken: process.env.META_ACCESS_TOKEN,
    googleCalendarAccessToken: process.env.GOOGLE_CALENDAR_ACCESS_TOKEN
  }
}
