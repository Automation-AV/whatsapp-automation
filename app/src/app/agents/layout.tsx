import ProtectedLayout from '@/components/ProtectedLayout'

export default function AgentsLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedLayout>{children}</ProtectedLayout>
}
