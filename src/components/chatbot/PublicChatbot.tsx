'use client';

import React from 'react';
import Link from 'next/link';
import { MessageSquare, X, Send, Sparkles, ExternalLink, HelpCircle } from 'lucide-react';
import { ChatMessage } from '@/types';
import { INITIAL_CHAT_MESSAGES, getMockChatbotReply } from '@/services/mock/aiService';
import { useSiteContent } from '@/lib/siteContentStore';
import { cn } from '@/lib/utils';

const SUGGESTED_QUESTIONS = [
  'What are your membership plans?',
  'Membership epdi book panrathu?',
  'Gym opening time enna?',
  'Trial session book panna mudiyuma?',
  'உங்கள் ஜிம் உறுப்பினர் திட்டங்கள் என்ன?',
  'Monthly membership price evlo?',
];

export function PublicChatbot() {
  const siteData = useSiteContent();
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState('');
  const [isTyping, setIsTyping] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const endRef = React.useRef<HTMLDivElement>(null);
  const msgCounterRef = React.useRef(1);
  const typingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, open]);

  React.useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const sendMessage = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const nextId = msgCounterRef.current;
    msgCounterRef.current += 2;

    const userMsg: ChatMessage = {
      id: `u-${nextId}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'Now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);

    typingTimerRef.current = setTimeout(() => {
      const reply = getMockChatbotReply(trimmed, siteData);
      const botMsg: ChatMessage = {
        id: `b-${nextId + 1}`,
        sender: 'assistant',
        text: reply.text,
        timestamp: 'Now',
        language: reply.language,
        sourcePage: reply.sourcePage,
        isUnknown: reply.isUnknown,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 450);
  };

  return (
    <div className="fixed right-5 bottom-5 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cta-glow flex items-center gap-2.5 rounded-full bg-primary px-5 py-3.5 font-label text-[14px] font-semibold uppercase tracking-wider text-on-primary shadow-xl transition-colors duration-120 hover:bg-primary-hover"
          aria-label="Open FITZONE AI Assistant"
        >
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">Ask AI Assistant</span>
        </button>
      ) : (
        <div className="flex h-[540px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container shadow-2xl">
          <div className="flex items-center justify-between border-b border-outline-variant bg-surface px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-primary-container text-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-[15px] font-bold text-on-surface">
                  {siteData.content.brandName} AI Assistant
                </p>
                <p className="font-mono text-[11px] text-on-surface-variant">
                  English • Tamil • Tanglish
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              aria-label="Close chatbot"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col gap-1',
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[88%] whitespace-pre-line rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed',
                    msg.sender === 'user'
                      ? 'bg-primary font-semibold text-on-primary'
                      : 'border border-outline-variant bg-surface-container-high text-on-surface'
                  )}
                >
                  {msg.text}
                </div>
                {msg.sender === 'assistant' && (msg.sourcePage || msg.language || msg.isUnknown) && (
                  <div className="flex flex-wrap items-center gap-2 px-1 font-mono text-[10px] text-on-surface-variant">
                    {msg.language && <span>Lang: {msg.language}</span>}
                    {msg.sourcePage && (
                      <Link
                        href={msg.sourcePage}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Source: {msg.sourcePage}
                        <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                      </Link>
                    )}
                    {msg.isUnknown && (
                      <Link
                        href="/contact"
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded bg-primary-container px-2 py-0.5 font-medium text-on-primary-container hover:bg-primary/30"
                      >
                        <HelpCircle className="h-2.5 w-2.5" aria-hidden="true" />
                        Send enquiry to staff
                      </Link>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-start" aria-live="polite" aria-label="Assistant is typing">
                <div className="flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-high px-3.5 py-2.5">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          <div className="border-t border-outline-variant bg-surface-container-low px-3 py-2.5">
            <div className="flex gap-1.5 overflow-x-auto pb-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="shrink-0 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 text-[11px] text-on-surface-variant transition-colors hover:border-primary/60 hover:text-primary"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask in English, Tamil, or Tanglish..."
                className="flex-1 rounded border border-outline-variant bg-surface-container px-3 py-2 text-[13px] text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
