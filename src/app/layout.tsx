import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pipeline 3C',
  description: 'CRM de pipeline de vendas baseado no método 3C',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
