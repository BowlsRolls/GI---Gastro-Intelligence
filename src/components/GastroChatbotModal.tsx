import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Bot,
  Send,
  X,
  Trash2,
  Sparkles,
  User,
  HelpCircle,
} from 'lucide-react';
import { ChatMessage } from '../types';

interface GastroChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  contextHint?: string;
  initialQuestion?: string;
}

export const GastroChatbotModal: React.FC<GastroChatbotModalProps> = ({
  isOpen,
  onClose,
  contextHint,
  initialQuestion,
}) => {
  const { chatMessages, sendChatMessage, clearChatHistory, isChatLoading, businessProfile } = useApp();
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [chatMessages, isOpen]);

  useEffect(() => {
    if (isOpen && initialQuestion && initialQuestion.trim().length > 0) {
      sendChatMessage(initialQuestion);
    }
  }, [isOpen, initialQuestion]);

  if (!isOpen) return null;

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = inputText.trim();
    if (!text || isChatLoading) return;
    setInputText('');
    await sendChatMessage(text);
  };

  const handlePromptClick = (prompt: string) => {
    setInputText(prompt);
    inputRef.current?.focus();
  };

  const samplePrompts = [
    { label: 'Sushireis Bestand & Standzeit', query: 'Wie viel Sushireis haben wir auf Lager und welche Standzeit-Regel gilt?' },
    { label: 'Fisch-Wareneingang HACCP', query: 'Welche Temperaturvorschrift und Dokumentationspflicht gilt bei der Fischannahme?' },
    { label: 'Avocado-Sortierung', query: 'Wie läuft die morgendliche Reifegrad-Prüfung der Avocados ab?' },
    { label: 'Lieferfenster Großhändler', query: 'Wann liefern Transgourmet und EDEKA diese Woche?' },
    { label: 'TYW Roh- vs. Fertigabfall', query: 'Wie unterscheidet sich die Verbuchung von Rohabfall und Fertigabfall im TYW?' },
    { label: 'Beleg-Scan & Preiswarnung', query: 'Ab wie viel Prozent Preiserhöhung schlägt der Preisalarm im Beleg-Scan an?' },
    { label: '14 Hauptallergene Kennzeichnung', query: 'Welche Allergene müssen wir bei unseren Poke-Bowls besonders deklarieren?' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-6">
      <div className="flex flex-col h-full max-h-[85vh] w-full max-w-3xl rounded-[8px] bg-[#18181b] border border-[rgba(242,239,235,0.16)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(242,239,235,0.1)] bg-[#111113] px-5 py-4 text-[#f2efeb]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#10b981] text-[#111113]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-display text-base font-extrabold tracking-tight">GI Gastro-Copilot</h3>
                <span className="font-mono text-[10px] font-bold text-[#10b981]">
                  · Gemini &amp; Betriebswissen
                </span>
              </div>
              <p className="text-xs text-[rgba(242,239,235,0.55)]">
                {businessProfile.businessName} · Betriebsspezifischer &amp; globaler Gastro-Assistent
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearChatHistory}
              title="Chatverlauf leeren"
              className="rounded-[4px] p-1.5 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[4px] p-1.5 text-[rgba(242,239,235,0.5)] hover:bg-[rgba(242,239,235,0.08)] hover:text-[#f2efeb] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Context Hint Banner */}
        {contextHint && (
          <div className="bg-[#10b981]/10 px-4 py-2 border-b border-[#10b981]/20 flex items-center justify-between text-xs text-[#10b981]">
            <div className="flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Kontext-Modus: {contextHint}</span>
            </div>
            <span className="font-mono text-[10px] text-[#10b981]/80">Live-Artikel &amp; Betriebsprofil aktiv</span>
          </div>
        )}

        {/* Chat Messages Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#111113]/60">
          {chatMessages.map((msg: ChatMessage) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-[#10b981] text-[#111113] mt-1">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[78%] rounded-[8px] p-4 text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#f2efeb] text-[#111113]'
                      : 'bg-[#18181b] text-[#f2efeb] border border-[rgba(242,239,235,0.1)]'
                  }`}
                >
                  <div className="whitespace-pre-wrap space-y-2">{msg.text}</div>
                  <div
                    className={`mt-2 text-[10px] text-right font-mono ${
                      isUser ? 'text-[#111113]/55' : 'text-[rgba(242,239,235,0.45)]'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>

                {isUser && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-[rgba(242,239,235,0.12)] text-[#f2efeb] mt-1">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isChatLoading && (
            <div className="flex gap-3 justify-start items-center">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-[#10b981] text-[#111113] animate-pulse">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-[8px] bg-[#18181b] border border-[rgba(242,239,235,0.1)] px-4 py-3 flex items-center gap-2 text-xs text-[rgba(242,239,235,0.75)]">
                <span className="flex gap-1 items-center">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] animate-bounce"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] animate-bounce [animation-delay:0.2s]"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10b981] animate-bounce [animation-delay:0.4s]"></span>
                </span>
                <span className="ml-1 font-mono text-[11px]">GI Copilot recherchiert im Betriebswissen...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Questions */}
        <div className="border-t border-[rgba(242,239,235,0.1)] bg-[#18181b] px-4 py-2.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[rgba(242,239,235,0.5)] block mb-1.5 flex items-center gap-1">
            <HelpCircle className="h-3 w-3" />
            <span>Häufige Fragen &amp; Schnellstart</span>
          </span>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {samplePrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePromptClick(p.query)}
                className="shrink-0 rounded-[4px] border border-[rgba(242,239,235,0.12)] bg-[#111113] px-2.5 py-1 text-[11px] font-semibold text-[rgba(242,239,235,0.8)] hover:border-[#10b981]/60 hover:text-[#10b981] transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input Footer */}
        <form onSubmit={handleSend} className="border-t border-[rgba(242,239,235,0.1)] bg-[#111113] p-3 sm:p-4 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Frage zu System, Artikeln, Beständen, Lieferanten oder HACCP stellen..."
            className="flex-1 rounded-[4px] border border-[rgba(242,239,235,0.16)] bg-[#18181b] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#f2efeb] placeholder:text-[rgba(242,239,235,0.35)] focus:border-[#10b981] focus:outline-none"
            disabled={isChatLoading}
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isChatLoading}
            className="flex items-center gap-1.5 rounded-[4px] bg-[#10b981] px-4 py-2.5 text-xs sm:text-sm font-extrabold text-[#111113] hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Senden</span>
          </button>
        </form>
      </div>
    </div>
  );
};
