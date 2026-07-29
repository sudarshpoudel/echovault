import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EchoVault — Where Memories Live Forever',
  description: 'Preserve the voices, stories, and moments of the people you love — forever.',
  keywords: ['family memories', 'memory preservation', 'voice recording', 'family history'],
  openGraph: {
    title: 'EchoVault',
    description: 'Preserve the voices, stories, and moments of the people you love.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
