import AppShell from '@/components/shell/AppShell'

export const metadata = {
  title: 'Suscripción | AVA OS',
}

export default function SubscriptionsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
