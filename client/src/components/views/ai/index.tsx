import React, { FormEvent, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import useAuthHeader from "react-auth-kit/hooks/useAuthHeader";
import useAuthUser from "react-auth-kit/hooks/useAuthUser";
import useSignOut from "react-auth-kit/hooks/useSignOut";
import { useTranslation } from "react-i18next";
import { Bot, Check, Clipboard, MessageSquare, RotateCcw, Send, Sparkles, StopCircle, Trash2 } from "lucide-react";
import gsap from "gsap";

import useAxiosInstance from "@/api";
import type { TUser } from "@/interfaces/user";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type AiFeature = { id: string; title: string; description: string; prompt: string };
type AiMessage = { id: string; role: "user" | "assistant"; content: string; feature?: string; failed?: boolean };
type FeatureResponse = { role: string; features: AiFeature[] };
type AiStatus = { state: "ready" | "limited" | "unavailable"; configured: boolean; remaining: number; limit: number; resetAt: number; checkedAt: string };
const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "/api";

const AiAssistantView: React.FC = () => {
  const { t, i18n } = useTranslation();
  const axios = useAxiosInstance();
  const authHeader = useAuthHeader();
  const signOut = useSignOut();
  const user = useAuthUser<TUser>() as TUser | null;
  const capabilities = useQuery({ queryKey: ["ai", "capabilities", user?.role], queryFn: async () => (await axios.get("/ai/capabilities")).data.data as FeatureResponse, retry: 1, staleTime: 5 * 60_000 });
  const serviceStatus = useQuery({ queryKey: ["ai", "status"], queryFn: async () => (await axios.get("/ai/status")).data.data as AiStatus, retry: 1, staleTime: 10_000, refetchInterval: 20_000 });
  const [featureId, setFeatureId] = useState("assistant");
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const statusDotRef = useRef<HTMLSpanElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const feature = capabilities.data?.features.find((entry) => entry.id === featureId) ?? capabilities.data?.features[0];

  useEffect(() => {
    const area = conversationRef.current;
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [messages]);
  useEffect(() => {
    const root = pageRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      gsap.fromTo(".ai-enter", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, stagger: 0.08, ease: "power2.out" });
    }, root);
    return () => context.revert();
  }, []);
  useEffect(() => {
    const dot = statusDotRef.current;
    if (!dot || serviceStatus.data?.state !== "ready" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.to(dot, { scale: 1.28, opacity: 0.72, duration: 0.9, repeat: -1, yoyo: true, ease: "sine.inOut" });
    return () => { tween.kill(); gsap.set(dot, { clearProps: "transform,opacity" }); };
  }, [serviceStatus.data?.state]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const updateMessage = (id: string, update: (current: AiMessage) => AiMessage) => setMessages((current) => current.map((item) => item.id === id ? update(item) : item));
  const send = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || streaming || !feature) return;
    const userMessage: AiMessage = { id: makeId(), role: "user", content: text, feature: featureId };
    const assistantMessage: AiMessage = { id: makeId(), role: "assistant", content: "", feature: featureId };
    const history = messages.slice(-6).map(({ role, content }) => ({ role, content: content.slice(-1600) }));
    setMessages((current) => [...current, userMessage, assistantMessage]);
    setDraft("");
    setStreaming(true);
    void serviceStatus.refetch();
    const aborter = new AbortController();
    abortRef.current = aborter;
    try {
      const response = await fetch(`${apiBase}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(authHeader ? { Authorization: authHeader } : {}) },
        body: JSON.stringify({ feature: featureId, message: text, history, stream: true, language: i18n.language.toLowerCase().startsWith("my") ? "my" : i18n.language.toLowerCase().startsWith("en") ? "en" : "auto" }),
        signal: aborter.signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        if (response.status === 401) signOut();
        void serviceStatus.refetch();
        throw new Error(body.message || t("ai.errors.request", "The AI request could not be completed."));
      }
      if (!response.body) throw new Error(t("ai.errors.stream", "Streaming is unavailable in this browser."));
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      let received = false;
      const consumeFrame = (frame: string) => {
        const event = frame.split(/\r?\n/).find((line) => line.startsWith("event:"))?.slice(6).trim() || "message";
        const data = frame.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
        if (!data) return;
        const payload = JSON.parse(data);
        if (event === "message" && typeof payload.delta === "string") {
          received = true;
          updateMessage(assistantMessage.id, (item) => ({ ...item, content: item.content + payload.delta }));
        }
        if (event === "error") throw new Error(payload.message || t("ai.errors.request", "The AI request could not be completed."));
      };
      while (true) {
        const { value, done } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const frames = pending.split(/\r?\n\r?\n/);
        pending = frames.pop() ?? "";
        for (const frame of frames) consumeFrame(frame);
        if (done) break;
      }
      if (pending.trim()) consumeFrame(pending);
      if (!received) throw new Error(t("ai.errors.empty", "The AI returned an empty response."));
      void serviceStatus.refetch();
    } catch (error) {
      if ((error as Error).name === "AbortError") updateMessage(assistantMessage.id, (item) => item.content ? item : ({ ...item, content: t("ai.stopped", "Generation stopped.") }));
      else updateMessage(assistantMessage.id, (item) => ({ ...item, content: item.content ? `${item.content}\n\n${(error as Error).message}` : (error as Error).message, failed: true }));
    } finally {
      abortRef.current = null;
      setStreaming(false);
      void serviceStatus.refetch();
    }
  };

  const onSubmit = (event: FormEvent) => { event.preventDefault(); void send(draft); };
  const stop = () => abortRef.current?.abort();
  const clear = () => { stop(); setMessages([]); };
  const retryLast = () => {
    const previous = [...messages].reverse().find((message) => message.role === "user");
    if (previous) void send(previous.content);
  };
  const copy = async (message: AiMessage) => {
    await navigator.clipboard.writeText(message.content);
    setCopiedId(message.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const status = serviceStatus.data;
  const statusState = status?.state ?? (serviceStatus.isError ? "unavailable" : "checking");
  const statusColors = statusState === "ready"
    ? { dot: "bg-emerald-500", pill: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", label: t("ai.status.ready", "AI OK") }
    : statusState === "limited"
      ? { dot: "bg-amber-500", pill: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300", label: t("ai.status.notReady", "AI not ready") }
      : statusState === "unavailable"
        ? { dot: "bg-rose-500", pill: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300", label: t("ai.status.notReady", "AI not ready") }
        : { dot: "bg-muted-foreground", pill: "border-border bg-muted/50 text-muted-foreground", label: t("ai.status.checking", "Checking AI status…") };

  return <main ref={pageRef} className="mx-auto flex w-full max-w-6xl flex-col gap-4 pb-6">
    <header className="ai-enter flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><div className="mb-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"><Sparkles size={14}/>{t("ai.badge", "ConnectED AI")}</div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("ai.title", "AI school assistant")}</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("ai.subtitle", "Get role-aware help grounded in the school information you are allowed to see.")}</p></div>
      <div className="flex flex-wrap items-center gap-2"><div role="status" aria-live="polite" className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${statusColors.pill}`}><span ref={statusDotRef} className={`h-2.5 w-2.5 rounded-full ${statusColors.dot}`} aria-hidden="true"/><span>{statusColors.label}</span></div><Button variant="outline" onClick={clear} disabled={!messages.length && !streaming}><Trash2 size={16}/>{t("ai.clear", "Clear conversation")}</Button></div>
    </header>

    {capabilities.isLoading ? <Card className="h-20 animate-pulse"/> : capabilities.isError ? <Card className="p-5 text-sm text-destructive">{t("ai.errors.capabilities", "AI capabilities could not be loaded. Refresh to try again.")}</Card> : <>
      <section className="ai-enter flex gap-2 overflow-x-auto pb-1" aria-label={t("ai.tools", "Assistant tools")}>{capabilities.data?.features.map((item) => <button key={item.id} type="button" onClick={() => setFeatureId(item.id)} aria-pressed={featureId === item.id} title={t(`ai.features.${item.id}.description`, item.description)} className={`shrink-0 rounded-full border px-3 py-2 text-xs font-medium transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 ${featureId === item.id ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground"}`}>{t(`ai.features.${item.id}.title`, item.title)}</button>)}</section>
      <Card className="ai-enter flex h-[min(70dvh,760px)] min-h-[380px] flex-col overflow-hidden shadow-md sm:min-h-[520px]">
        <div className="flex items-center gap-3 border-b bg-muted/20 px-4 py-3 sm:px-5"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary"><Bot size={18}/></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{feature ? t(`ai.features.${feature.id}.title`, feature.title) : t("ai.title", "AI school assistant")}</p><p className="truncate text-xs text-muted-foreground">{feature ? t(`ai.features.${feature.id}.description`, feature.description) : ""}</p></div><span className="rounded-full border px-2 py-1 text-[13px] capitalize text-muted-foreground">{user?.role?.replace(/-/g, " ")}</span></div>
        <div ref={conversationRef} className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6" aria-live="polite" aria-relevant="additions text">
          {!messages.length ? <div className="mx-auto flex min-h-64 max-w-xl flex-col items-center justify-center text-center"><span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><MessageSquare size={25}/></span><h2 className="text-lg font-semibold">{t("ai.empty_title", "What would you like help with?")}</h2><p className="mt-2 text-sm text-muted-foreground">{feature ? t(`ai.features.${feature.id}.description`, feature.description) : ""}</p><button type="button" onClick={() => feature?.prompt && void send(feature.prompt)} className="mt-5 max-w-full rounded-xl border bg-background px-4 py-3 text-left text-sm leading-6 transition hover:border-primary/40 hover:bg-muted">{feature?.prompt}</button></div> : messages.map((message) => <article key={message.id} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[94%] min-w-0 sm:max-w-[82%] ${message.role === "user" ? "order-1" : "order-2"}`}><div className={`rounded-2xl px-4 py-3 sm:px-5 ${message.role === "user" ? "rounded-br-md bg-primary text-primary-foreground shadow-sm" : "rounded-bl-md border bg-card shadow-sm"}`}>{!message.content && streaming && message.role === "assistant" ? <ThinkingIndicator label={t("ai.thinking", "Thinking through your question")} /> : <MarkdownText text={message.content} />}</div>{message.role === "assistant" && message.content && <div className="mt-1 flex items-center gap-2 px-1"><Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void copy(message)}>{copiedId === message.id ? <Check size={13}/> : <Clipboard size={13}/>} {copiedId === message.id ? t("ai.copied", "Copied") : t("ai.copy", "Copy")}</Button>{message.failed && <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={retryLast}><RotateCcw size={13}/>{t("ai.retry", "Retry")}</Button>}</div>}</div></article>)}
        </div>
        <div className="shrink-0 border-t bg-background p-3 sm:p-4"><form onSubmit={onSubmit} className="mx-auto flex max-w-4xl items-end gap-2"><Textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(draft); } }} placeholder={t("ai.input_placeholder", "Ask a question… (Enter to send, Shift+Enter for a new line)")} maxLength={4000} rows={2} className="max-h-32 min-h-12 resize-y" aria-label={t("ai.input_label", "Your message")} disabled={streaming}/>{streaming ? <Button type="button" variant="outline" size="icon" aria-label={t("ai.stop", "Stop generating")} onClick={stop}><StopCircle size={17}/></Button> : <Button type="submit" size="icon" aria-label={t("ai.send", "Send message")} disabled={!draft.trim()}><Send size={17}/></Button>}</form><p className="mx-auto mt-2 flex max-w-4xl items-center justify-between gap-2 text-[13px] text-muted-foreground"><span>{t("ai.disclaimer", "AI can make mistakes. Verify important school information before acting.")}</span><span className="shrink-0">{draft.length}/4000</span></p></div>
      </Card>
    </>}
  </main>;
};

const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Render only a small safe Markdown subset as React nodes; no HTML is trusted. */
const renderInline = (text: string) => text.split(/(\*\*[^*]+\*\*|`[^`]+`|<mark>[^<]+<\/mark>)/g).map((part, index) => {
  if (part.startsWith("**") && part.endsWith("**")) return <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>;
  if (part.startsWith("<mark>") && part.endsWith("</mark>")) return <mark key={index} className="bg-primary/10 text-primary p-0.5 rounded">{part.slice(6, -7)}</mark>;
  if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">{part.slice(1, -1)}</code>;
  return <React.Fragment key={index}>{part}</React.Fragment>;
});

/** Render a safe Markdown subset as readable paragraphs, headings, and real lists. */
const MarkdownText: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    const trimmed = lines[i].trim();
    if (!trimmed) { i += 1; continue; }
    const heading = trimmed.match(/^#{1,3}\s+(.+)/);
    if (heading) {
      blocks.push(<h3 key={`h-${i}`} className="pt-1 text-base font-semibold leading-6">{renderInline(heading[1])}</h3>);
      i += 1;
      continue;
    }
    const listItem = trimmed.match(/^(?:[-*•]\s+|\d+[.)]\s+)(.+)/);
    if (listItem) {
      const ordered = /^\d+[.)]\s+/.test(trimmed);
      const items: React.ReactNode[] = [];
      while (i < lines.length) {
        const match = lines[i].trim().match(/^(?:[-*•]\s+|\d+[.)]\s+)(.+)/);
        if (!match || /^\d+[.)]\s+/.test(lines[i].trim()) !== ordered) break;
        items.push(<li key={i} className="pl-1">{renderInline(match[1])}</li>);
        i += 1;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(<List key={`list-${i}`} className={`space-y-1.5 pl-5 marker:text-primary ${ordered ? "list-decimal" : "list-disc"}`}>{items}</List>);
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^#{1,3}\s+/.test(lines[i].trim()) && !/^(?:[-*•]\s+|\d+[.)]\s+)/.test(lines[i].trim())) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    blocks.push(<p key={`p-${i}`} className="whitespace-pre-wrap leading-7">{renderInline(paragraph.join(" "))}</p>);
  }
  return <div className="space-y-3 break-words text-sm text-foreground sm:text-[17px]">{blocks}</div>;
};

const ThinkingIndicator: React.FC<{ label: string }> = ({ label }) => {
  const dotsRef = useRef<HTMLSpanElement[]>([]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.to(dotsRef.current, { y: -4, opacity: 0.45, duration: 0.42, stagger: 0.12, repeat: -1, yoyo: true, ease: "sine.inOut" });
    return () => { tween.kill(); };
  }, []);
  return <div className="flex items-center gap-3 py-1 text-sm text-muted-foreground" role="status" aria-label={label}><span className="flex items-center gap-1" aria-hidden="true">{[0, 1, 2].map((index) => <span key={index} ref={(node) => { if (node) dotsRef.current[index] = node; }} className="h-2 w-2 rounded-full bg-primary" />)}</span><span>{label}</span></div>;
};

export default AiAssistantView;
