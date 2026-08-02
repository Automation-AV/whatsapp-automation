import AppShell from '@/components/shell/AppShell'

export const metadata = {
  title: 'CRM | AVA OS',
}

export default function CrmLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
