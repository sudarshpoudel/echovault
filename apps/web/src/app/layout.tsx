import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EchoVault — Where Memories Live Forever',
  description: 'Capture the voices, stories, and moments of the people you love for future generations.',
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
      <head>
        {/* Inline script: apply stored theme before first paint to prevent flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('echovault-theme');if(t==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}
