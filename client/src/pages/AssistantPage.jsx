import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Bot, Loader2, MapPin, Send, Sparkles, Users } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { CATEGORY_LABELS, formatDateString } from "../utils/format";

const EXAMPLES = [
  "Find a meeting room for 8 people tomorrow afternoon",
  "Is there a laboratory free tomorrow morning?",
  "Which equipment can I book this week?",
];

const tidy = (text) => text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "");

function SuggestionCard({ s }) {
  return (
    <Link
      to={`/resources/${s.resourceId}?date=${s.date}`}
      className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-300 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold text-slate-900">{s.name}</p>
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
          {CATEGORY_LABELS[s.category] || s.category}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <span className="flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-slate-400" /> {s.location}
        </span>
        <span className="flex items-center gap-1">
          <Users className="h-3.5 w-3.5 text-slate-400" /> Up to {s.capacity}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-700">
        <span className="font-medium">{formatDateString(s.date)}:</span>{" "}
        {s.availableRanges.map((r) => `${r.startTime}-${r.endTime}`).join(", ")}
      </p>
      <p className="mt-2 text-sm font-medium text-indigo-600">Review and book</p>
    </Link>
  );
}

export default function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || loading) return;

    const next = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const payload = next
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 500) }));
      const res = await api.post("/agent/chat", { messages: payload });
      setMessages([
        ...next,
        {
          role: "assistant",
          content: res.data.reply,
          suggestions: res.data.suggestions || [],
          notice: res.data.notice,
        },
      ]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    send(input);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ReserveX AI Assistant</h1>
          <p className="text-sm text-slate-600">
            Describe what you need. I check real availability, but you confirm every booking yourself.
          </p>
        </div>
      </div>

      <div className="mt-6 flex h-[60vh] flex-col rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="py-6 text-center">
              <Bot className="mx-auto h-10 w-10 text-indigo-300" />
              <p className="mt-3 font-medium text-slate-900">How can I help you book?</p>
              <div className="mt-4 flex flex-col items-center gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => send(ex)}
                    className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-sm text-white">
                  {m.content}
                </p>
              </div>
            ) : (
              <div key={i} className="max-w-[90%] space-y-3">
                {m.notice && (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{m.notice}</p>
                )}
                <p className="whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2.5 text-sm text-slate-800">
                  {tidy(m.content)}
                </p>
                {m.suggestions?.length > 0 && (
                  <div className="grid gap-2">
                    {m.suggestions.map((s) => (
                      <SuggestionCard key={`${s.resourceId}-${s.date}`} s={s} />
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking availability...
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-slate-200 p-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="e.g. A room for 6 people on Monday morning"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}