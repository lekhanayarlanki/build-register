import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { toast } from "sonner";

export type VoiceLang = "en" | "te" | "hi";

const LANG_MAP: Record<VoiceLang, string> = {
  en: "en-IN",
  te: "te-IN",
  hi: "hi-IN",
};

const LANG_KEY = "buildtrack-voice-lang";

export function getVoiceLang(): VoiceLang {
  if (typeof window === "undefined") return "en";
  return (localStorage.getItem(LANG_KEY) as VoiceLang) || "en";
}
export function setVoiceLang(l: VoiceLang) {
  if (typeof window !== "undefined") localStorage.setItem(LANG_KEY, l);
}

export function speak(text: string, langOverride?: VoiceLang) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const lang = LANG_MAP[langOverride ?? getVoiceLang()];
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.95;
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang === lang) || voices.find((x) => x.lang.startsWith(lang.split("-")[0]));
  if (v) u.voice = v;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function SpeakButton({ text, className = "" }: { text: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      aria-label={`Say ${text}`}
      className={`grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 ${className}`}
    >
      <Volume2 className="h-4 w-4" />
    </button>
  );
}

type SR = any;

export function useSpeechRecognition() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const ref = useRef<SR>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSupported(!!Ctor);
  }, []);

  const start = (onResult: (text: string) => void) => {
    if (typeof window === "undefined") return;
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor) {
      toast.error("Voice input not supported in this browser");
      return;
    }
    const r = new Ctor();
    r.lang = LANG_MAP[getVoiceLang()];
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.continuous = false;
    r.onstart = () => setListening(true);
    r.onerror = (e: any) => {
      setListening(false);
      if (e.error !== "aborted") toast.error(`Voice: ${e.error || "error"}`);
    };
    r.onend = () => setListening(false);
    r.onresult = (e: any) => {
      const t = e.results?.[0]?.[0]?.transcript ?? "";
      if (t) onResult(t.trim());
    };
    ref.current = r;
    try { r.start(); } catch { /* ignore double-start */ }
  };

  const stop = () => {
    try { ref.current?.stop(); } catch { /* noop */ }
  };

  return { supported, listening, start, stop };
}

export function MicButton({
  onText,
  className = "",
  size = "md",
}: {
  onText: (text: string) => void;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { supported, listening, start, stop } = useSpeechRecognition();
  const dims = size === "lg" ? "h-12 w-12" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const icon = size === "lg" ? "h-5 w-5" : "h-4 w-4";
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (listening) stop();
        else start(onText);
      }}
      aria-label="Speak to enter"
      title="Speak to enter"
      className={`grid ${dims} shrink-0 place-items-center rounded-full transition ${
        listening ? "bg-red-500 text-white animate-pulse" : "bg-primary/10 text-primary hover:bg-primary/20"
      } ${className}`}
    >
      {listening ? <MicOff className={icon} /> : <Mic className={icon} />}
    </button>
  );
}

export function LangSelect({ className = "" }: { className?: string }) {
  const [lang, setLang] = useState<VoiceLang>(getVoiceLang());
  return (
    <select
      value={lang}
      onChange={(e) => {
        const v = e.target.value as VoiceLang;
        setLang(v);
        setVoiceLang(v);
      }}
      className={`rounded-md border bg-background px-2 py-1 text-xs ${className}`}
      aria-label="Voice language"
    >
      <option value="en">English</option>
      <option value="te">తెలుగు</option>
      <option value="hi">हिन्दी</option>
    </select>
  );
}

// Try to parse a spoken sentence like:
//  "raju took 500 rupees today"
//  "mark raju present" / "raju absent" / "raju half day"
// Returns a partial command; caller applies against workers list.
export type ParsedAttendanceCmd = {
  workerHint?: string;
  status?: "P" | "A" | "H";
  advance?: number;
};

export function parseAttendanceSpeech(text: string): ParsedAttendanceCmd {
  const t = text.toLowerCase();
  const out: ParsedAttendanceCmd = {};
  const amt = t.match(/(\d[\d,]*)\s*(?:rupees|rupee|rs|₹)?/);
  if (amt) {
    const n = Number(amt[1].replace(/,/g, ""));
    if (!Number.isNaN(n) && /rupee|rs|₹|took|advance|money/.test(t)) out.advance = n;
  }
  if (/\b(half|1\/2|half\s*day|adha|aadha)\b/.test(t)) out.status = "H";
  else if (/\b(absent|not present|nahi|leave|chhutti)\b/.test(t)) out.status = "A";
  else if (/\b(present|mark|hazir|aaya|came|attend)\b/.test(t)) out.status = "P";

  // Extract candidate name: strip common command words
  const stripped = t
    .replace(/\b(mark|present|absent|half\s*day|half|took|rupees|rupee|rs|today|money|advance|and|the|for|of|₹|\d[\d,]*)\b/g, " ")
    .replace(/[^\p{L}\s]/gu, " ")
    .trim();
  if (stripped) out.workerHint = stripped.split(/\s+/)[0];
  return out;
}
