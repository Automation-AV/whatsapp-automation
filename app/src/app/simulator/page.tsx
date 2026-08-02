'use client'

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { TypingIndicator } from '@/components/conversations'
import PageContainer from '@/components/layout/PageContainer'
import PageHeader from '@/components/layout/PageHeader'
import Button from '@/components/ui/Button'
import { processIncomingMessage } from '@/lib/conversationEngine'

interface ChatMessage {
  id: string
  direction: 'inbound' | 'outbound'
  text: string
  createdAt: string
}

function formatTime(date: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))
}

export default function SimulatorPage() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-message',
      direction: 'outbound',
      text: 'Hola, soy AVA. Este es el simulador del centro de conversaciones. Escríbeme para comenzar.',
      createdAt: new Date().toISOString(),
    },
  ])
  const [isTyping, setIsTyping] = useState(false)

  const conversationEndRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [messages, isTyping])

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
      }
    }
  }, [])

  function sendMessage() {
    const cleanMessage = message.trim()

    if (!cleanMessage || isTyping) return

    const result = processIncomingMessage({
      companyId: 'demo-company',
      channel: 'whatsapp',
      contact: {
        id: 'demo-user',
        name: 'Jan Carlos',
        phone: '+34600000000',
      },
      text: cleanMessage,
    })

    const incomingMessage: ChatMessage = {
      id: result.incomingMessage.id,
      direction: 'inbound',
      text: result.incomingMessage.text,
      createdAt: result.incomingMessage.createdAt,
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      incomingMessage,
    ])

    setMessage('')
    setIsTyping(true)

    typingTimeoutRef.current = setTimeout(() => {
      const automatedReply: ChatMessage = {
        id: result.automatedReply.id,
        direction: 'outbound',
        text: result.automatedReply.text,
        createdAt: result.automatedReply.createdAt,
      }

      setMessages((currentMessages) => [
        ...currentMessages,
        automatedReply,
      ])

      setIsTyping(false)
      inputRef.current?.focus()
    }, 900)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sendMessage()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  function clearConversation() {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    setIsTyping(false)
    setMessage('')
    setMessages([
      {
        id: crypto.randomUUID(),
        direction: 'outbound',
        text: 'Conversación reiniciada. ¿En qué puedo ayudarte?',
        createdAt: new Date().toISOString(),
      },
    ])

    inputRef.current?.focus()
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <PageContainer className="max-w-6xl">
        <PageHeader
          title="Simulador de WhatsApp"
          subtitle="Prueba el flujo conversacional antes de conectar un número real."
          actions={
            <Button type="button" variant="ghost" onClick={clearConversation}>
              Reiniciar conversación
            </Button>
          }
        />

        <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl shadow-black/30">
          <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-emerald-500 font-semibold text-slate-950">
                AV
              </div>

              <div className="min-w-0">
                <p className="truncate font-semibold text-white">
                  AVA Asistente Virtual
                </p>

                <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Disponible
                </div>
              </div>
            </div>

            <div className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
              Modo simulación
            </div>
          </header>

          <div
            className="h-[540px] overflow-y-auto bg-slate-950/70 px-4 py-6 sm:px-8"
            aria-live="polite"
          >
            <div className="mx-auto flex max-w-4xl flex-col gap-4">
              <div className="self-center rounded-full border border-slate-800 bg-slate-900/90 px-4 py-1.5 text-xs text-slate-400">
                Conversación de prueba
              </div>

              {messages.map((chatMessage) => {
                const isCustomer = chatMessage.direction === 'inbound'

                return (
                  <article
                    key={chatMessage.id}
                    className={`flex ${
                      isCustomer ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-lg sm:max-w-[72%] ${
                        isCustomer
                          ? 'rounded-br-md bg-cyan-500 text-slate-950'
                          : 'rounded-bl-md border border-slate-700 bg-slate-800 text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm leading-6">
                        {chatMessage.text}
                      </p>

                      <div
                        className={`mt-1.5 flex items-center justify-end gap-1 text-[11px] ${
                          isCustomer
                            ? 'text-slate-900/70'
                            : 'text-slate-400'
                        }`}
                      >
                        <span>{formatTime(chatMessage.createdAt)}</span>

                        {isCustomer ? (
                          <span aria-label="Mensaje enviado">✓✓</span>
                        ) : null}
                      </div>
                    </div>
                  </article>
                )
              })}

              {isTyping ? (
                <div className="flex justify-start">
                  <div>
                    <TypingIndicator />
                    <span className="mt-2 block text-xs text-slate-400">AVA está escribiendo</span>
                  </div>
                </div>
              ) : null}

              <div ref={conversationEndRef} />
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-800 bg-slate-900 p-4"
          >
            <div className="mx-auto flex max-w-4xl items-end gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor="simulator-message" className="sr-only">
                  Escribe un mensaje
                </label>

                <textarea
                  ref={inputRef}
                  id="simulator-message"
                  rows={1}
                  value={message}
                  disabled={isTyping}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    isTyping
                      ? 'Espera la respuesta de AVA...'
                      : 'Escribe un mensaje...'
                  }
                  className="max-h-32 min-h-12 w-full resize-none rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>

              <button
                type="submit"
                disabled={!message.trim() || isTyping}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-xl text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
                aria-label="Enviar mensaje"
              >
                ➤
              </button>
            </div>

            <p className="mx-auto mt-2 max-w-4xl text-xs text-slate-500">
              Presiona Enter para enviar. Usa Shift + Enter para una nueva línea.
            </p>
          </form>
        </section>
      </PageContainer>
    </main>
  )
}
