import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Send, Loader2, User, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Message = { role: "user" | "assistant"; content: string };

const QUICK_QUESTIONS = [
  "Quando devo fazer a próxima revisão?",
  "Qual a calibragem correta dos pneus?",
  "Como maximizar a autonomia?",
  "Quais fluidos preciso verificar?",
];

interface Props {
  vehicleId: number;
  vehicleName: string;
}

export function VehicleChat({ vehicleId, vehicleName }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text: string) {
    if (!text.trim() || isStreaming) return;

    const userMessage: Message = { role: "user", content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setIsStreaming(true);

    const assistantMessage: Message = { role: "assistant", content: "" };
    setMessages((prev) => [...prev, assistantMessage]);

    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const response = await fetch(`${BASE}/api/garage/vehicles/${vehicleId}/chat`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-10),
        }),
      });

      if (!response.ok) {
        throw new Error(response.status === 401 ? "Sua sessão expirou. Entre novamente para usar a VoltiCar IA." : "Erro ao conectar com a IA");
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      let pending = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // Junta pedaços: uma linha pode chegar dividida entre dois blocos.
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                accumulated += data.content;
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = { role: "assistant", content: accumulated };
                  return updated;
                });
              }
            } catch {}
          }
        }
      }
    } catch (e: any) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: e?.message?.includes("sessão") ? e.message : "Desculpe, ocorreu um erro ao processar sua pergunta. Tente novamente.",
        };
        return updated;
      });
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 280px)", minHeight: "400px" }}>
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500/10 to-violet-500/10 border border-blue-500/20 rounded-xl p-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <p className="text-white font-semibold">VoltiCar IA</p>
            <p className="text-gray-400 text-xs">Especialista no seu {vehicleName} • Sempre disponível</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-400 text-xs">Online</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {messages.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-500/20 rounded-full flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-blue-400" />
              </div>
              <div className="bg-gray-800/80 rounded-2xl rounded-tl-sm p-4 max-w-xs">
                <p className="text-gray-200 text-sm">
                  Olá! Sou a VoltiCar IA, especialista no seu <strong className="text-blue-300">{vehicleName}</strong>. Conheço as especificações completas e o histórico de manutenção do seu veículo.
                </p>
                <p className="text-gray-400 text-sm mt-2">Como posso ajudar?</p>
              </div>
            </div>

            <div className="ml-11">
              <p className="text-gray-600 text-xs mb-2">Perguntas frequentes:</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-700 hover:border-blue-500/50 rounded-xl px-3 py-1.5 transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-start gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-emerald-500/20" : "bg-blue-500/20"}`}>
                {msg.role === "user"
                  ? <User className="w-4 h-4 text-emerald-400" />
                  : <Zap className="w-4 h-4 text-blue-400" />
                }
              </div>
              <div className={`rounded-2xl p-4 max-w-xs md:max-w-sm text-sm leading-relaxed whitespace-pre-wrap ${msg.role === "user" ? "bg-emerald-500/15 text-gray-100 rounded-tr-sm" : "bg-gray-800/80 text-gray-200 rounded-tl-sm"}`}>
                {msg.content}
                {msg.role === "assistant" && isStreaming && i === messages.length - 1 && !msg.content && (
                  <span className="inline-flex gap-1">
                    <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={endRef} />
      </div>

      {/* Input */}
      <div className="mt-4 flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
          placeholder="Pergunte sobre o seu veículo..."
          disabled={isStreaming}
          className="flex-1 bg-gray-800 border border-gray-700 focus:border-blue-500/50 text-white placeholder-gray-500 rounded-xl px-4 py-3 text-sm outline-none transition-colors disabled:opacity-50"
        />
        <Button
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || isStreaming}
          className="bg-blue-500 hover:bg-blue-600 text-white rounded-xl px-4 disabled:opacity-40"
        >
          {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
    </div>
  );
}
