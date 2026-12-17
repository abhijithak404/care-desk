import type { Metadata } from 'next';
import './globals.css';
import { ClinicProvider } from '@/context/ClinicContext';
import { BillingProvider } from '@/context/BillingContext';
import { CommsProvider } from '@/context/CommsContext';
import { TeamProvider } from '@/context/TeamContext';

export const metadata: Metadata = {
  title: 'CareDesk — Clinic Management & Live Patient Flow',
  description:
    'Modern clinic operations dashboard for scheduling, live patient queue, doctor workspace, and real-time mobile sync.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ClinicProvider>
          <CommsProvider>
            <BillingProvider>
              <TeamProvider>{children}</TeamProvider>
            </BillingProvider>
          </CommsProvider>
        </ClinicProvider>
      </body>
    </html>
  );
}
