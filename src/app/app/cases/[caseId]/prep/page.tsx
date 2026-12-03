"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useQuery } from "convex/react";
import { use, useRef, useState } from "react";
import { Bot, Send } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import {
  Button,
  PageHeader,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

type Persona = "judge" | "defendant_pro_se" | "defendant_counsel";
const PERSONAS: { key: Persona; label: string; desc: string }[] = [
  { key: "judge", label: "The judge", desc: "Calm, procedural, asks targeted questions" },
  { key: "defendant_pro_se", label: "Defendant (pro se)", desc: "Scattered, emotional, may try to derail" },
  { key: "defendant_counsel", label: "Defendant + counsel", desc: "Sharp lawyer raising real objections" },
];

export default function PrepPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const [persona, setPersona] = useState<Persona>("judge");
  const [turns, setTurns] = useState<{ role: "user" | "agent"; text: string }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  async function send() {
    if (!input.trim() || busy) return;
    const msg = input;
    setInput("");
    const nextTurns = [...turns, { role: "user" as const, text: msg }];
    setTurns(nextTurns);
    setBusy(true);
    try {
      const r = await fetch("/api/prep/turn", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId: id,
          persona,
          history: turns,
          userMessage: msg,
        }),
      });
      const data = await r.json();
      setTurns([...nextTurns, { role: "agent", text: data.text }]);
      requestAnimationFrame(() =>
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }),
      );
    } finally {
      setBusy(false);
    }
  }

  async function getScore() {
    setBusy(true);
    try {
      const r = await fetch("/api/prep/score", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id, transcript: turns }),
      });
      setScore(await r.json());
    } finally {
      setBusy(false);
    }
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}/docket`}
        backLabel="Docket"
        eyebrow="Hearing prep"
        title="Hearing rehearsal"
        description="Practice with the judge or defendant. State your elements, cite evidence, and justify damages."
      />

      <div className="flex flex-wrap gap-2">
        {PERSONAS.map((p) => (
          <button
            key={p.key}
            onClick={() => {
              setPersona(p.key);
              setTurns([]);
              setScore(null);
            }}
            className={`rounded-md border bg-card px-3 py-2 text-left text-xs transition hover:bg-accent ${
              persona === p.key ? "border-primary bg-accent ring-2 ring-ring/30" : ""
            }`}
          >
            <div className="font-medium">{p.label}</div>
            <div className="text-muted-foreground">{p.desc}</div>
          </button>
        ))}
      </div>

      <Surface className="p-0">
        <div ref={scrollRef} className="h-[50vh] space-y-3 overflow-y-auto p-4">
          {turns.length === 0 ? (
            <div className="text-sm text-muted-foreground">
              {persona === "judge"
                ? 'The judge will start. Try "Your Honor, may I begin my statement of the case?"'
                : "You are up. Start with how you would open in court."}
            </div>
          ) : (
            turns.map((t, i) => (
              <div key={i} className={t.role === "user" ? "flex justify-end" : ""}>
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                    t.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                  }`}
                >
                  {t.text}
                </div>
              </div>
            ))
          )}
          {busy && (
            <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <Bot className="h-3.5 w-3.5" />
              Thinking...
            </div>
          )}
        </div>
      </Surface>

      <div className="flex gap-2">
        <TextInput
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="What do you say next?"
          disabled={busy}
        />
        <Button onClick={send} disabled={busy || !input.trim()}>
          <Send className="h-4 w-4" />
          Send
        </Button>
      </div>

      {turns.length >= 4 && (
        <Button variant="secondary" onClick={getScore} disabled={busy}>
          Score this rehearsal
        </Button>
      )}

      {score && (
        <Surface className="space-y-3 text-sm">
          <div className="font-semibold">Scorecard</div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {Object.entries(score.scores).map(([k, v]) => (
              <li key={k} className="flex justify-between border-b py-1">
                <span className="capitalize">{k.replace(/([A-Z])/g, " $1")}</span>
                <span className="font-medium">{String(v)}/5</span>
              </li>
            ))}
          </ul>
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground">Top win</div>
            <div>{score.topWin}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground">Most important fix</div>
            <div>{score.topGap}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground">Drills</div>
            <ul className="ml-5 list-disc">
              {(score.drills ?? []).map((d: string, i: number) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        </Surface>
      )}
    </div>
  );
}
