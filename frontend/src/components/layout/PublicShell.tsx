import React from 'react';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { PublicChatbot } from '@/components/chatbot/PublicChatbot';

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-on-surface">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <PublicChatbot />
    </div>
  );
}
