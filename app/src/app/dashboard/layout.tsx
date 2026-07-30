import AppShell from '@/components/shell/AppShell'

export const metadata = {
  title: 'Dashboard | AVA OS',
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <AppShell>{children}</AppShell>
}
