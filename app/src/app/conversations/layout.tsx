import AppShell from '@/components/shell/AppShell'

export const metadata = {
  title: 'WhatsApp | AVA OS',
}

export default function ConversationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
