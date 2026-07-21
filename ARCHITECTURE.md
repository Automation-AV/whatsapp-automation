# Arquitectura de la plataforma SaaS IA

## Visión general
Plataforma SaaS multiempresa para asistentes IA empresariales que operan con WhatsApp, Google Calendar, Gmail y un CRM integrado. Cada empresa mantiene su propia separación de datos, configuración y usuarios.

## Componentes principales

- Frontend: Next.js + React + TypeScript + Tailwind CSS + Shadcn UI.
- Backend: Firebase Functions en TypeScript, con lógica de integración, herramientas IA y webhooks.
- Base de datos: Firebase Firestore.
- Autenticación: Firebase Authentication con Google Login y Email/Password.
- Almacenamiento: Firebase Storage para documentos, plantillas y recursos de agente.
- IA: OpenAI API con Tool Calling y memoria conversacional.
- Integraciones externas: WhatsApp Cloud API, Google Calendar API, Gmail API.

## Arquitectura SaaS multiempresa

### Empresas y aislamiento
Cada empresa (`companies/{companyId}`) define:
- configuración propia
- roles y permisos
- agentes IA
- usuarios
- leads, clientes y conversaciones
- integraciones conectadas

Las reglas de Firestore y las funciones deben validar que `companyId` se derive del contexto del usuario autenticado o de claims.

### Roles y permisos
Roles clave:
- `owner`
- `admin`
- `manager`
- `agent`
- `viewer`

Permisos:
- gestión de agentes
- lectura/escritura de CRM
- acceso a agenda
- configuración de WhatsApp y API
- control de facturación y suscripción

### Subcuentas verticales
Verticales de inicio:
- constructoras
- reformas
- inmobiliarias
- hoteles rurales
- ciberseguridad

Cada vertical puede preconfigurar:
- agente de ejemplo
- flujo de conversación
- plantillas de WhatsApp
- CRM personalizado
- herramientas relevadas

## Flujo de datos

1. El usuario inicia sesión con Firebase Auth.
2. La UI consulta datos de `companies/{companyId}` y permisos con Firestore.
3. El agente IA recibe preguntas de clientes mediante WhatsApp o chat.
4. Un webhook de WhatsApp envía eventos a Firebase Functions.
5. Functions orquesta la llamada a OpenAI y Tool Calling.
6. OpenAI puede invocar herramientas: crear lead, agendar cita, enviar WhatsApp, mandar correo.
7. Las acciones quedan registradas en Firestore y en auditoría.

## Integraciones

- WhatsApp Cloud API: webhook entrante + mensajes salientes + plantillas.
- Google Calendar API: disponibilidad, creación, cancelación y reprogramación de eventos.
- Gmail API: envío de correos transaccionales y notificaciones.
- OpenAI Tool Calling: definir funciones seguras y registradas en Firestore.

## Seguridad y escalabilidad

- Aislamiento por `companyId` en consultas.
- Firebase Auth con claims de empresa y roles.
- Reglas de Firestore basadas en `request.auth.uid` + `companyId`.
- Auditoría en `auditLogs/{logId}`.
- Uso de colas de funciones para acciones de alta latencia si crece la carga.
- Firestore con índices compuestos para búsquedas de leads, conversaciones y citas.

## Buenas prácticas

- No almacenar datos sensibles en cliente.
- Validar en backend cada petición.
- Usar funciones con `region('us-central1')` o `region('europe-west1')` para latencia.
- Configurar cuotas y límites de llamadas OpenAI.
- Mantener el diseño modular: `agents`, `crm`, `whatsapp`, `calendar`.
