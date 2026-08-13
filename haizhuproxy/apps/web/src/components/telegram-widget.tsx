"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, Send, X, Minus } from "lucide-react";
import { useBotConfig } from "./bot-config-provider";
import { cn } from "@/lib/utils";

interface Message {
  id: number;
  from: "bot" | "user";
  text: string;
  ts: number;
}

let msgId = 0;

export function TelegramWidget() {
  const { config } = useBotConfig();
  const [open, setOpen] = React.useState(false);
  const [minimized, setMinimized] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [messages, setMessages] = React.useState<Message[]>([]);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const initialized = React.useRef(false);

  React.useEffect(() => {
    if (open && !initialized.current && config.enabled) {
      initialized.current = true;
      setMessages([
        {
          id: ++msgId,
          from: "bot",
          text: config.welcomeMessage,
          ts: Date.now(),
        },
      ]);
    }
  }, [open, config.enabled, config.welcomeMessage]);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const send = () => {
    const text = input.trim();
    if (!text) return;
    const userMsg: Message = {
      id: ++msgId,
      from: "user",
      text,
      ts: Date.now(),
    };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    // Simulated bot echo — in production this proxies to the Telegram Bot API.
    window.setTimeout(() => {
      setMessages((m) => [
        ...m,
        {
          id: ++msgId,
          from: "bot",
          text: "Thanks for reaching out! A support agent will reply shortly. For instant help, open Telegram and message us directly.",
          ts: Date.now(),
        },
      ]);
    }, 700);
  };

  if (!config.enabled) return null;

  const posClass =
    config.position === "bottom-left" ? "left-5 sm:left-6" : "right-5 sm:right-6";

  return (
    <div
      className={cn("fixed bottom-5 z-[60] flex flex-col items-end", posClass)}
      style={{ ["--bot-accent" as string]: config.accentColor }}
    >
      <AnimatePresence>
        {open && !minimized && (
          <motion.div
            key="window"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 flex h-[28rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl"
            role="dialog"
            aria-label="Telegram support chat"
          >
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-border bg-card/80 px-4 py-3">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
                <MessageCircle className="h-5 w-5" />
                <span className="absolute -right-0 -top-0 flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {config.botUsername}
                </p>
                <p className="text-xs text-primary">● Online now</p>
              </div>
              <button
                onClick={() => setMinimized(true)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label="Minimize chat"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label="Close chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto bg-background/40 p-4"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "flex",
                    m.from === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm",
                      m.from === "user"
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : "rounded-bl-sm border border-border bg-card text-card-foreground"
                    )}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Input */}
            <div className="flex items-center gap-2 border-t border-border bg-card/80 p-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder={config.placeholder}
                className="flex-1 rounded-full border border-input bg-background/60 px-4 py-2 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Chat message"
              />
              <button
                onClick={send}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating action button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => {
          if (minimized) setMinimized(false);
          setOpen((o) => !o);
        }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl glow-primary"
        aria-label={open ? "Close chat" : "Open Telegram chat"}
      >
        {open && !minimized ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageCircle className="h-6 w-6" />
        )}
      </motion.button>
    </div>
  );
}
