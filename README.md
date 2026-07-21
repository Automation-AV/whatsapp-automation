# Empleado Virtual IA - SaaS Multiempresa

Plataforma inicial para administrar agentes IA empresariales con WhatsApp, CRM y agenda inteligente.

## Estructura del proyecto

- `app/`: frontend con Next.js + React + TypeScript + Tailwind.
- `functions/`: backend Firebase Functions en TypeScript.

## Objetivos

- Multiempresa con datos aislados.
- Agentes IA configurables.
- Integración WhatsApp Cloud API.
- Google Calendar y Gmail.
- OpenAI Tool Calling y memoria conversacional.

## Primeros pasos

1. Instalar dependencias:
   - `npm install` en la raíz
   - `cd app && npm install`
   - `cd functions && npm install`
2. Configurar Firebase:
   - `firebase login`
   - `firebase init` (Authentication, Firestore, Functions)
   - Reemplazar `your-firebase-project-id` en `.firebaserc`
3. Variables de entorno:
   - `OPENAI_API_KEY`
   - `WHATSAPP_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
4. Ejecutar emuladores:
   - `firebase emulators:start`

## Modelo de datos Firestore

- `companies/{companyId}`
  - `settings`
  - `plan`
  - `integrations`
  - `users`
  - `agents`
  - `crm`
  - `whatsappThreads`
  - `calendarEvents`
  - `auditLogs`

- `users/{userId}`
  - `companyId`
  - `role`
  - `profile`

- `agents/{agentId}`
  - `name`, `type`, `personality`, `tools`

- `crm/leads/{leadId}`
- `crm/clients/{clientId}`
- `crm/opportunities/{oppId}`
- `crm/conversations/{conversationId}`

- `whatsappThreads/{threadId}`
- `calendarEvents/{eventId}`

## Roadmap por fases

1. MVP básico: autenticación, multiempresa, dashboard, agentes estáticos, webhook WhatsApp.
2. IA básica con OpenAI y funciones de calendario.
3. CRM + leads + agenda.
4. Integración WhatsApp avanzada y plantillas.
5. Suscripciones mensuales y facturación.

## Verticales iniciales

- Constructoras
- Reformas
- Inmobiliarias
- Hoteles rurales
- Ciberseguridad
