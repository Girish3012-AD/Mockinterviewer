import type { Metadata } from 'next';
import { ToastProvider } from '@/components/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: 'Live Mock Interview Simulator',
  description:
    "An interactive, voice-enabled mock technical interview simulator featuring 'Alex', an AI technical recruiter.",
  openGraph: {
    title: 'Live Mock Interview Simulator',
    description:
      "An interactive, voice-enabled mock technical interview simulator featuring 'Alex', an AI technical recruiter.",
  },
};

export const dynamic = 'force-dynamic';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}