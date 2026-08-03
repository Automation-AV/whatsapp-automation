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

## Staging controlado

El staging usa un proyecto Firebase independiente y un único número de prueba de Meta. Nunca reutilice identificadores, datos o secretos de producción.

### Requisitos e instalación

- Node.js 22, npm 10, Java 21 o posterior y Firebase CLI local.
- Instalar exactamente el lockfile con `npm ci`.
- Copiar `.env.example`, `app/.env.example` y `functions/.env.example` a archivos locales ignorados y reemplazar únicamente valores del entorno.
- Los valores `NEXT_PUBLIC_FIREBASE_*` son configuración pública del cliente; los tokens de Meta, app secret y verify token nunca son públicos.

### Vincular un futuro proyecto

```bash
npx firebase login
npx firebase use --add
```

Seleccione el proyecto Firebase creado manualmente para staging y asigne el alias `staging`. Verifique con `npx firebase use` y `npx firebase projects:list`. No edite el placeholder para convertirlo en un identificador real versionado.

### Emuladores, tests y builds

```bash
npm run emulators
npm run test:rules
npm test
npm run typecheck
npm run build
```

`test:rules` usa el proyecto seguro `demo-whatsapp-rules` y no requiere credenciales reales.

### Secretos y bootstrap

Configure los secretos administrados de staging con los nombres `META_WEBHOOK_VERIFY_TOKEN` y `META_APP_SECRET`. Para modos `cloud_api` y `coexistence`, el access token de cada empresa reside exclusivamente en Google Cloud Secret Manager; Firestore conserva solo su referencia opaca server-only en `integrationSecrets/{companyId}`. Consulte los [permisos IAM mínimos](docs/security/WHATSAPP_SECRET_MANAGER_IAM.md). El modo `legacy` conserva su secreto global actual. Ningún token se guarda en `companies`, archivos `.env`, comandos documentados o el navegador. `OPENAI_API_KEY` no es necesario para el reconocimiento determinista y debe permanecer sin configurar mientras `aiRepliesEnabled=false`.

Después de registrar al propietario y completar onboarding, use credenciales de aplicación predeterminadas autorizadas y ejecute:

```bash
APP_ENV=staging FIREBASE_PROJECT_ID=<staging-project-id> PILOT_OWNER_UID=<uid> \
WHATSAPP_PHONE_NUMBER_ID=<meta-test-phone-id> \
npm run bootstrap:staging
```

El script es idempotente, rechaza producción y deja todo outbound deshabilitado. No recibe ni imprime tokens.

### Orden de despliegue y activación

1. Revisar coste/billing y vincular el alias staging.
2. Ejecutar tests, typecheck y builds.
3. Desplegar reglas e índices: `npx firebase deploy --only firestore:rules,firestore:indexes --project staging`.
4. Configurar secretos administrados y desplegar Functions: `npx firebase deploy --only functions --project staging`.
5. Hosting no está configurado en `firebase.json`: el proyecto usa Next.js dinámico y Firebase framework Hosting exige una decisión explícita de billing/experimento. Antes de desplegar frontend, aprobar el proveedor de staging y añadir su configuración en un bloque separado.
6. Ejecutar bootstrap, verificar webhook y completar [PILOT_ACTIVATION_CHECKLIST](docs/pilot/PILOT_ACTIVATION_CHECKLIST.md).
7. Ante cualquier anomalía, seguir [ROLLBACK_RUNBOOK](docs/pilot/ROLLBACK_RUNBOOK.md) inmediatamente.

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
