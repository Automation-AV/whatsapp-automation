# WhatsApp Cloud API Credentials

## Objetivo

Explicar todas las credenciales necesarias para conectar AVA OS con Meta WhatsApp Cloud API.

---

# Arquitectura

Usuario

↓

WhatsApp

↓

Meta Cloud API

↓

Webhook AVA OS (Next.js)

↓

Conversation Engine

↓

OpenAI

↓

Meta Cloud API

↓

Usuario

---

# Variables necesarias

## WHATSAPP_VERIFY_TOKEN

Quién lo genera:
Nosotros.

Dónde se utiliza:
- Meta Developers
- Vercel
- .env.local

Para qué sirve:
Verificación del webhook.

Cómo generarlo:

Cadena aleatoria larga.

Ejemplo:

AVA_OS_VERIFY_xxxxxxxxxxxxxxxxx

Nunca reutilizar ejemplos en producción.

---

## WHATSAPP_ACCESS_TOKEN

Quién lo genera:

Meta Developers

Ruta exacta:

App Dashboard

↓

WhatsApp

↓

API Setup

↓

Temporary Access Token
o Permanent Access Token

Uso:

Enviar mensajes mediante Cloud API.

---

## WHATSAPP_PHONE_NUMBER_ID

Ruta:

App Dashboard

↓

WhatsApp

↓

API Setup

Campo:

Phone Number ID

Uso:

Identificar el número empresarial.

---

## WHATSAPP_APP_SECRET

Ruta:

App Dashboard

↓

Settings

↓

Basic

↓

App Secret

Uso:

Validar la firma HMAC enviada por Meta.

Nunca debe exponerse al cliente.

---

## WHATSAPP_API_VERSION

Valor recomendado actualmente:

v23.0

Debe actualizarse cuando Meta retire una versión.

---

# Variables en Vercel

Mostrar únicamente los nombres.

WHATSAPP_VERIFY_TOKEN

WHATSAPP_ACCESS_TOKEN

WHATSAPP_PHONE_NUMBER_ID

WHATSAPP_API_VERSION

WHATSAPP_APP_SECRET

No incluir valores.

---

# Variables locales

Mostrar el formato:

WHATSAPP_VERIFY_TOKEN=<WEBHOOK_VERIFY_TOKEN>

WHATSAPP_ACCESS_TOKEN=<META_ACCESS_TOKEN>

WHATSAPP_PHONE_NUMBER_ID=<WHATSAPP_PHONE_NUMBER_ID>
WHATSAPP_API_VERSION=v23.0

WHATSAPP_APP_SECRET=<META_APP_SECRET>

---

# Checklist previo a producción

☐ Dominio público funcionando.

☐ Landing accesible.

☐ Firebase Auth operativo.

☐ Variables configuradas.

☐ Webhook responde GET.

☐ Firma HMAC validada.

☐ Callback registrado en Meta.

☐ Campo messages suscrito.

☐ Número de prueba añadido.

☐ Primer mensaje recibido.

☐ Primera respuesta enviada.

---

# Seguridad

Nunca guardar secretos en Git.

Nunca publicar .env.local.

Nunca mostrar App Secret.

Nunca mostrar Access Token.

Usar únicamente variables de entorno.
