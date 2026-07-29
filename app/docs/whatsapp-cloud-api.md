# WhatsApp Cloud API en AVA OS

Esta integración recibe mensajes de texto de WhatsApp en Next.js, los
procesa con el motor conversacional existente y responde al mismo
remitente mediante WhatsApp Cloud API.

## Variables de entorno

Copia las siguientes variables a `.env.local` y completa sus valores.
No publiques ni añadas ese archivo a Git.

```dotenv
WHATSAPP_VERIFY_TOKEN=un_valor_aleatorio_elegido_por_ti
WHATSAPP_ACCESS_TOKEN=token_de_acceso_de_meta
WHATSAPP_PHONE_NUMBER_ID=id_del_numero_de_whatsapp
WHATSAPP_API_VERSION=v23.0
WHATSAPP_APP_SECRET=secreto_de_la_aplicacion_de_meta
```

- `WHATSAPP_VERIFY_TOKEN`: texto secreto elegido por ti. Debe coincidir
  exactamente con el que introduzcas al registrar el webhook en Meta.
- `WHATSAPP_ACCESS_TOKEN`: token con permiso para enviar mensajes desde
  el número configurado.
- `WHATSAPP_PHONE_NUMBER_ID`: identificador numérico mostrado en la
  sección de configuración de la API de WhatsApp.
- `WHATSAPP_API_VERSION`: versión de Graph API. Si se omite, AVA OS usa
  `v23.0`. Conviene fijarla y actualizarla de forma controlada cuando
  Meta retire una versión.
- `WHATSAPP_APP_SECRET`: secreto de la aplicación usado para validar la
  firma `X-Hub-Signature-256`. En producción es obligatorio. En
  desarrollo local puede omitirse únicamente para pruebas manuales sin
  Meta.

Estas variables son exclusivamente de servidor. No uses el prefijo
`NEXT_PUBLIC_`.

## Ejecutar el proyecto

Desde el directorio de la aplicación:

```bash
cd "/Users/janarroyo/Desktop/watsapp aut/app"
npm install
npm run dev
```

La ruta local del webhook es:

```text
http://127.0.0.1:3000/api/whatsapp/webhook
```

## Exponer localhost con HTTPS

Meta necesita una URL HTTPS pública. Puedes iniciar un túnel temporal
con una herramienta que ya tengas instalada, por ejemplo:

```bash
ngrok http 3000
```

o:

```bash
cloudflared tunnel --url http://127.0.0.1:3000
```

No es necesario instalar ninguna herramienta para compilar AVA OS.
Conserva el proceso de Next.js y el túnel abiertos durante la prueba.
Las URL gratuitas suelen cambiar al reiniciar el túnel.

## Configurar Meta Developers

1. Abre tu aplicación en Meta Developers y entra en **WhatsApp >
   Configuration**.
2. En la configuración del webhook, usa como callback la URL HTTPS del
   túnel seguida de:

   ```text
   /api/whatsapp/webhook
   ```

   Por ejemplo:

   ```text
   https://tu-subdominio-del-tunel.example/api/whatsapp/webhook
   ```

3. Introduce como token de verificación exactamente el valor de
   `WHATSAPP_VERIFY_TOKEN`. Este token lo eliges tú; no es el access
   token.
4. Verifica y guarda el webhook.
5. Suscribe el campo `messages` de la cuenta de WhatsApp.
6. En **WhatsApp > API Setup**, añade y verifica el número destinatario
   desde el que harás la prueba si la cuenta sigue en modo de
   desarrollo. Meta enviará un código de verificación a ese número.
7. Copia el ID del número emisor, el access token y el secreto de la
   aplicación a las variables correspondientes. Reinicia Next.js
   después de modificar `.env.local`.

## Probar el flujo

1. Confirma que `npm run dev` y el túnel HTTPS siguen activos.
2. Envía un mensaje de texto desde el número destinatario autorizado al
   número de prueba o número empresarial configurado en Meta.
3. Comprueba en la terminal de Next.js el evento
   `message_received`. El número del remitente aparecerá oculto salvo
   sus cuatro últimos dígitos.
4. El motor de conversaciones generará una respuesta y la ruta la
   enviará al mismo remitente.
5. Comprueba que la respuesta llega a WhatsApp y que aparece el evento
   `response_sent`.

Los eventos que solo incluyen estados `sent`, `delivered` o `read` no
generan respuestas. Los tipos que no sean `text` también se ignoran.

## Errores frecuentes

- **Token de verificación inválido (403):** el valor introducido en Meta
  no coincide exactamente con `WHATSAPP_VERIFY_TOKEN`.
- **Webhook no accesible:** el túnel se cerró, cambió de URL, no apunta
  al puerto 3000 o no usa HTTPS.
- **Firma rechazada (401):** `WHATSAPP_APP_SECRET` no pertenece a la
  aplicación que firma el webhook.
- **Permisos del access token:** genera un token válido para la cuenta y
  confirma que permite enviar mensajes de WhatsApp.
- **Número no autorizado:** añade y verifica el destinatario en API
  Setup mientras la aplicación esté en modo de desarrollo.
- **Versión de API incorrecta:** fija en `WHATSAPP_API_VERSION` una
  versión de Graph API admitida por tu aplicación y reinicia Next.js.
- **ID de número distinto:** confirma que `WHATSAPP_PHONE_NUMBER_ID`
  coincide con `metadata.phone_number_id` del webhook.

## Idempotencia y persistencia

La ruta reclama cada `message.id` antes de responder y conserva un
registro acotado durante 24 horas. La implementación actual está
encapsulada en `src/lib/whatsappMessageStore.ts` y usa memoria del
proceso porque la aplicación Next.js no dispone de Firebase Admin ni de
credenciales administrativas. Esto evita duplicados dentro de una
instancia activa y conserva el intercambio reciente para depuración,
pero no comparte el estado entre réplicas ni sobrevive a un reinicio.

Antes de escalar esta ruta a varias instancias, sustituye esa
implementación por una reclamación transaccional persistente en
Firestore (o por otro almacén compartido). Los mensajes persistentes de
la integración existente en Cloud Functions usan Firebase Admin; no se
ha importado esa dependencia en la aplicación Next.js para evitar
mezclar credenciales de cliente y servidor.
