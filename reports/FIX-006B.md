# FIX-006B · Experiencia de conversación y mensajería interna

## Auditoría y layout

La rejilla anterior cambiaba según el ancho de la ventana, incluyendo el espacio ocupado por la barra lateral, y reservaba dos columnas de ancho fijo. El historial y la bandeja tenían alturas mínimas propias. El pie de la bandeja quedaba fuera del bloque con scroll y el compositor competía con un historial de altura limitada. En espacios estrechos se apilaban los tres paneles completos. Los textos sin espacios y los controles flexibles podían aumentar el ancho necesario del panel central.

La rejilla usa ahora el ancho disponible dentro de AVA OS. Muestra tres paneles en contenedores de al menos 55 rem. Entre 38 y 55 rem, mantiene la bandeja y permite alternar historial y contacto. Por debajo de 38 rem, la navegación muestra un panel a la vez. La bandeja, el historial y la ficha lateral tienen scroll independiente. El compositor ocupa su propia fila al pie del historial. Los textos largos se envuelven y los controles que pueden ocupar varias líneas admiten salto de línea. El layout mantiene Sora, Inter y los tokens del Design System. La cabecera y la navegación principal conservan su estructura.

## Operaciones y datos

- `contact` y `addInternalMessage` se incorporan a `manageConversations` con `handleCors` y autenticación de Firebase para `owner`, `admin`, `manager` y `agent`. La empresa de la sesión es la única que determina la ruta de Firestore.
- La ficha lee los datos actuales del cliente o lead ya vinculado al hilo interno. Muestra nombre, teléfono y correo disponibles. El enlace abre una ficha CRM de consulta. Los hilos históricos de WhatsApp pueden mostrar el número derivado de un ID compatible con el formato telefónico internacional y mantienen el CRM sin vincular cuando no hay una relación registrada.
- `addInternalMessage` valida el hilo, un UUID v4 y texto de hasta 2000 caracteres con contenido después de eliminar los espacios de los extremos. Se admiten saltos de línea y tabulaciones. Verifica que el contacto vinculado existe en la empresa antes de crear un mensaje nuevo.
- El mensaje se guarda en `companies/{companyId}/whatsappThreads/{threadId}/messages/internal_{requestId}` con `kind: internal`, `direction: outbound`, `status: recorded`, autor y fecha de servidor. La misma transacción actualiza el resumen y la fecha del hilo. El estado del hilo y su agente se conservan.
- Una primera escritura devuelve `201`. Un reintento con el mismo UUID, texto y autor devuelve `200` con el mismo ID. El mismo UUID con otro texto o autor devuelve `409`. El compositor conserva el borrador y la clave al fallar, mientras la conversación sigue abierta en la interfaz. Se desmonta al cambiar de hilo o empresa. Los hilos de WhatsApp se rechazan para esta operación.
- El historial diferencia disposición entrante y saliente, fecha y hora, origen y estado. Un mensaje interno se presenta como «Interno · Registrado». Los acuses de proveedor se presentan con su estado y los salientes sin identificador del proveedor se marcan sin confirmación. El historial se recarga tras la confirmación y se desplaza al último mensaje nuevo.

## Transporte WhatsApp preparado para una fase posterior

La vista reutiliza el estado público del dashboard para informar de la conexión de WhatsApp y mantiene el compositor de ese canal deshabilitado. La operación interna solo escribe en Firestore. El webhook de Cloud Functions y la ruta heredada de Next.js conservan su comportamiento. La configuración del piloto, OpenAI, Calendar y las respuestas automáticas quedan fuera de esta intervención.

| Aspecto | Integración propuesta |
| --- | --- |
| Autorización | Una operación de transporte explícita y autenticada, limitada a roles autorizados para el envío. Resolver siempre empresa, hilo y destino en servidor. Aplicar los controles del piloto antes de resolver credenciales o invocar Meta. |
| Conexión y credenciales | Reutilizar `resolveWhatsAppServerConfiguration`, `resolveWhatsAppMetaCredentials` y la selección por modo de integración. Comprobar habilitación, conexión, número emisor y vigencia. Mantener las credenciales en el runtime de servidor. |
| Destino | Resolver un destinatario de WhatsApp vinculado en la empresa. Validar formato internacional y pertenencia antes de llamar a `sendWhatsAppMessage` o `sendWhatsAppTemplate`. |
| Ventana y plantillas | Evaluar del lado servidor el último mensaje entrante confirmado y la ventana de atención aplicable. Fuera de la ventana, exigir una plantilla aprobada con idioma y parámetros validados. |
| Idempotencia | Reservar transaccionalmente la clave de solicitud en `messages` antes de contactar al proveedor. Si la respuesta se pierde, mantener el resultado como incierto hasta reconciliarlo. Evitar el reenvío automático de un intento con resultado ambiguo. |
| Confirmación | Persistir el ID del proveedor al aceptar la petición. El webhook de Cloud Functions ya procesa estados de Meta. Diseñar la correlación por ID para que `sent`, `delivered`, `read` y `failed` reflejen los acuses correctos, incluso si llegan desordenados o repetidos. |

## Validación automatizada

```sh
npm run typecheck
env -u CORS_ALLOWED_ORIGINS npm test
node --test app/test/*.test.mjs test/staging-preflight.test.js
env -u CORS_ALLOWED_ORIGINS -u GOOGLE_APPLICATION_CREDENTIALS CI=1 \
  ./node_modules/.bin/firebase emulators:exec --project demo-whatsapp-conversations \
  --only auth,firestore \
  "node --test functions/test/conversation.test.js test/firestore.rules.test.js"
git diff --check
git status --short
git diff --stat
```

La prueba de integración verifica escritura y lectura en Firestore, duplicados concurrentes, reintento con la misma operación, colisión de UUID, conservación del estado y agente, datos CRM, token, roles, aislamiento, contenido inválido y rechazo del transporte para hilos de WhatsApp. Espías de las llamadas HTTP del runtime comprueban que el flujo no invoca proveedores externos.

Con Node.js 22.23.5 pasaron el typecheck, 87 pruebas de Functions, 61 pruebas de app y preflight, y 8 pruebas con Auth y Firestore emulados. La prueba de integración se ejecutó en la pasada de emuladores. `git diff --check` también pasó.

## Validación en navegador

Chrome Headless y una copia temporal de Next.js con Auth y Firestore de demostración. La copia cargó los archivos locales existentes de Sora e Inter y usó datos ficticios. El navegador bloqueó solicitudes HTTPS externas durante la prueba. Se verificaron los límites de los paneles, la separación respecto a la cabecera y la barra lateral, el ancho del documento y de los mensajes, el scroll independiente y la posición del compositor. También se revisaron las capturas del historial y del contacto.

La prueba automatizada de navegador simula la pérdida de la respuesta HTTP después del guardado y comprueba que el segundo intento muestra un solo mensaje interno. Usa un historial con un texto largo sin espacios y verifica el salto al último mensaje. También comprueba el enlace a la ficha CRM y el bloqueo del compositor de WhatsApp en una empresa de prueba desconectada.

| Resolución | Distribución verificada | Resultado |
| --- | --- | --- |
| 1440 × 900 | Tres paneles | Compositor visible, scroll independiente y paneles sin solaparse |
| 1280 × 800 | Tres paneles | Compositor visible, scroll independiente y paneles sin solaparse |
| 1024 × 768 | Bandeja y panel alternable | Historial y contacto alternan sin comprimir la interfaz |
| 768 × 1024 | Bandeja y panel alternable | Historial y contacto alternan sin comprimir la interfaz |
| 390 × 844 | Un panel con navegación | Se comprobó el cambio entre los tres paneles y la visibilidad del compositor |

Las cinco resoluciones pasaron los controles de ancho, solapamiento y posición del compositor. La revisión se realizó en Chrome de escritorio con viewport emulado. Next.js mostró su indicador de incidencias del modo de desarrollo en las capturas. El indicador quedó fuera de las mediciones de los paneles y no se validó una compilación de producción.

## Estado de Git

```text
$ git status --short
 M app/src/app/conversations/page.tsx
 M app/src/app/globals.css
 M app/src/components/conversations/ChatList.tsx
 M app/src/components/conversations/ContactPanel.tsx
 M app/src/components/conversations/ConversationLayout.tsx
 M app/src/components/conversations/ConversationView.tsx
 M app/src/components/conversations/EmptyState.tsx
 M app/src/components/conversations/MessageBubble.tsx
 M app/src/components/conversations/MessageComposer.tsx
 M functions/src/conversationFunction.ts
 M functions/test/conversation.test.js
?? app/src/app/crm/contact/
?? app/src/components/conversations/ConversationContactDetails.tsx
?? reports/FIX-006B.md

$ git diff --stat
 app/src/app/conversations/page.tsx                 | 107 +++++++++++++++------
 app/src/app/globals.css                            |  70 ++++++++++++++
 app/src/components/conversations/ChatList.tsx      |  14 ++-
 app/src/components/conversations/ContactPanel.tsx  |   4 +-
 .../conversations/ConversationLayout.tsx           |  46 ++++++---
 .../components/conversations/ConversationView.tsx  |  66 +++++++++++--
 app/src/components/conversations/EmptyState.tsx    |   2 +-
 app/src/components/conversations/MessageBubble.tsx |   6 +-
 .../components/conversations/MessageComposer.tsx   |  73 ++++++++------
 functions/src/conversationFunction.ts              |  72 ++++++++++++++
 functions/test/conversation.test.js                |  40 ++++++++
 11 files changed, 406 insertions(+), 94 deletions(-)
```
