interface IntegrationSecrets {
  whatsappAccessToken?: string
  whatsappAppSecret?: string
  googleCalendarAccessToken?: string
}

export async function getIntegrationSecrets(_companyId: string): Promise<IntegrationSecrets> {
  return {
    whatsappAccessToken: process.env.META_ACCESS_TOKEN,
    whatsappAppSecret: process.env.META_APP_SECRET,
    googleCalendarAccessToken: process.env.GOOGLE_CALENDAR_ACCESS_TOKEN
  }
}
