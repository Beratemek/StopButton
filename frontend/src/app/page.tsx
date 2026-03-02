// ╔══════════════════════════════════════════════════════════════════╗
// ║  HARD STOP - HALKA 1: FRONTEND (Next.js)                         ║
// ║  Bu dosya durdurma zincirinin İLK halkasıdır.                    ║
// ║  Kullanıcı "Durdur" butonuna bastığında buradaki abort()         ║
// ║  çağrısı tüm zinciri tetikler.                                   ║
// ╚══════════════════════════════════════════════════════════════════╝
"use client";

import { useState, useRef, useEffect, FormEvent } from "react";
import { Send, Square, Bot, User, Sparkles } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  stopped?: boolean;
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  // ┌─────────────────────────────────────────────────────────────┐
  // │ HARD STOP [1/5]: AbortController referansı                  │
  // │ useRef ile saklıyoruz çünkü React renderları arasında       │
  // │ kaybolmaması lazım. Bu obje fetch isteğini kontrol eder.    │
  // └─────────────────────────────────────────────────────────────┘
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;

    // ┌─────────────────────────────────────────────────────────────┐
    // │ HARD STOP [2/5]: Yeni bir AbortController oluştur           │
    // │ Her istek için AYRI bir controller lazım. Bu controller'ın  │
    // │ .signal özelliği fetch'e bağlanacak.                        │
    // └─────────────────────────────────────────────────────────────┘
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMsg = prompt.trim();
    const aiMsgId = crypto.randomUUID();

    const newUserMessage: Message = { id: crypto.randomUUID(), role: "user", content: userMsg };
    const newAiMessage: Message = { id: aiMsgId, role: "assistant", content: "" };
    const updatedMessages = [...messages, newUserMessage, newAiMessage];

    setPrompt("");
    setMessages(updatedMessages);
    setIsGenerating(true);

    // Chat history: boş AI mesajını hariç tut, backend'e sadece dolu mesajları gönder
    const chatHistory = updatedMessages
      .filter((m) => m.content.length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const response = await fetch("http://localhost:3001/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: chatHistory }),

        // ┌─────────────────────────────────────────────────────────┐
        // │ HARD STOP [3/5]: Signal'i fetch'e bağla                 │
        // │ BU SATIR TÜM MEKANİZMANIN BAŞLANGIÇ NOKTASIDIR.        │
        // │ controller.abort() çağrıldığında bu fetch anında ölür   │
        // │ ve sunucuya giden TCP bağlantısı fiziksel olarak kopar. │
        // └─────────────────────────────────────────────────────────┘
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (!response.body) throw new Error("Stream desteklenmiyor");

      // SSE stream okuyucu
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.token) {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === aiMsgId ? { ...msg, content: msg.content + parsed.token } : msg
                )
              );
            }
          } catch { /* JSON parse hatası, atla */ }
        }
      }

    } catch (error: any) {
      if (error.name === "AbortError") {
        // abort() çağrıldığında fetch "AbortError" fırlatır — bu BEKLENEN davranıştır
        setMessages((prev) =>
          prev.map((msg) => (msg.id === aiMsgId ? { ...msg, stopped: true } : msg))
        );
      } else {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === aiMsgId ? { ...msg, content: msg.content + `\n\n❌ ${error.message}` } : msg
          )
        );
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  // ┌─────────────────────────────────────────────────────────────────┐
  // │ HARD STOP [4/5]: Durdur butonu tıklandığında çağrılan fonksiyon │
  // │ controller.abort() → fetch ölür → TCP kopar → backend algılar   │
  // │ Bu TEK SATIR tüm zinciri tetikler.                              │
  // └─────────────────────────────────────────────────────────────────┘
  const handleStop = () => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
  };

  // ┌─────────────────────────────────────────────────────────────────┐
  // │ HARD STOP [5/5]: UI — Gönder/Durdur buton değişimi              │
  // │ isGenerating true iken kırmızı Durdur butonu gösterilir,        │
  // │ false iken mavi Gönder butonu gösterilir.                       │
  // └─────────────────────────────────────────────────────────────────┘
  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Qwen3 Chat — Hard Stop Demo</h1>
            <p className="text-xs text-gray-500">Gerçek AI • Mesaj geçmişi • Anlık durdurma</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-1">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full pt-32 text-center">
              <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-blue-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Qwen3 Chatbot</h2>
              <p className="text-gray-500 max-w-md">
                Gerçek bir AI modeline bağlı. Soru sorun, yanıt üretilirken{" "}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-50 text-red-600 rounded text-sm font-medium">
                  <Square className="w-3 h-3 fill-current" /> Durdur
                </span>{" "}
                butonuna basarak tüm üretimin kesildiğini gözlemleyin.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-3 py-4 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4 text-white" />
                </div>
              )}
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                msg.role === "user" ? "bg-blue-600 text-white" : "bg-white border border-gray-200 text-gray-800 shadow-sm"
              }`}>
                <div className="whitespace-pre-wrap text-[15px] leading-relaxed break-words">
                  {msg.content}
                  {msg.role === "assistant" && isGenerating && msg.content === "" && !msg.stopped && (
                    <span className="inline-flex items-center gap-1 text-gray-400">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </span>
                  )}
                </div>
                {msg.stopped && (
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 bg-amber-50 px-2 py-1 rounded-md">
                      <Square className="w-3 h-3 fill-current" />
                      Hard Stop — Üretim burada kesildi
                    </span>
                  </div>
                )}
                {msg.role === "assistant" && isGenerating && msg.content !== "" && !msg.stopped && (
                  <span className="inline-block w-0.5 h-4 bg-blue-600 animate-pulse ml-0.5 align-text-bottom" />
                )}
              </div>
              {msg.role === "user" && (
                <div className="w-8 h-8 rounded-lg bg-gray-200 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4 text-gray-600" />
                </div>
              )}
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="bg-white border-t border-gray-200 px-4 py-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Qwen3'e bir şey sorun..."
            disabled={isGenerating}
            className="flex-1 px-4 py-3 rounded-xl border border-gray-300 text-gray-800 bg-gray-50 outline-none transition-all focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:bg-white disabled:opacity-50 text-[15px]"
          />
          {/* HARD STOP [5/5]: Buton değişimi burada gerçekleşir */}
          {isGenerating ? (
            <button type="button" onClick={handleStop}
              className="shrink-0 w-12 h-12 flex items-center justify-center rounded-xl bg-red-500 hover:bg-red-600 text-white transition-colors shadow-lg shadow-red-500/25"
              title="Durdur (Hard Stop)">
              <Square className="w-5 h-5 fill-current" />
            </button>
          ) : (
            <button type="submit" disabled={!prompt.trim()}
              className="shrink-0 w-12 h-12 flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:bg-gray-300 disabled:shadow-none shadow-lg shadow-blue-600/25"
              title="Gönder">
              <Send className="w-5 h-5" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
