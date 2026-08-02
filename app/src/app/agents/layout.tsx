import AppShell from '@/components/shell/AppShell'

export const metadata = {
  title: 'Agentes IA | AVA OS',
}

export default function AgentsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
