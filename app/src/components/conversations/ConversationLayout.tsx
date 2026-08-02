import type { ReactNode } from 'react'

interface ConversationLayoutProps {
  chatList: ReactNode
  conversationView: ReactNode
  contactPanel: ReactNode
}

export default function ConversationLayout({
  chatList,
  conversationView,
  contactPanel,
}: ConversationLayoutProps) {
  return (
    <div className="grid min-h-[620px] overflow-hidden rounded-3xl border border-ava-border bg-ava-background xl:grid-cols-[320px_minmax(0,1fr)_280px]">
      <div className="border-b border-ava-border xl:border-b-0 xl:border-r" id="chat-list">
        {chatList}
      </div>
      <div className="border-b border-ava-border xl:border-b-0 xl:border-r" id="conversation-view">
        {conversationView}
      </div>
      <div id="contact-panel">{contactPanel}</div>
    </div>
  )
}
