"use client";

import { useState } from "react";
import type { WrittenResponse } from "@/lib/api/server";
import { evaluateWrittenAnswerAction, retryWrittenAnswerAction } from "@/app/written/actions";

function ScoreCard({label,value}:{label:string;value:number|null}){return <div className="written-score"><span>{label}</span><strong>{value===null?"—":`${value}%`}</strong></div>;}

export function WrittenAnswerWorkspace({questionId,initialResponse}:{questionId:string;initialResponse:WrittenResponse|null}){
  const [answer,setAnswer]=useState(initialResponse?.answer??"");
  const [response,setResponse]=useState<WrittenResponse|null>(initialResponse);
  const [busy,setBusy]=useState(false);const [error,setError]=useState<string|null>(null);
  async function evaluate(){setBusy(true);setError(null);const result=await evaluateWrittenAnswerAction({questionId,answer});if(result.ok)setResponse(result.response);else setError(result.message);setBusy(false);}
  async function retry(){if(!response)return;setBusy(true);setError(null);const result=await retryWrittenAnswerAction(response.id);if(result.ok)setResponse(result.response);else setError(result.message);setBusy(false);}
  return <div className="written-workspace">
    <section className="panel written-editor-card"><div className="section-title-row"><div><p className="eyebrow">Your response</p><h2>Explain your thinking</h2></div><span className="character-count">{answer.length}/5000</span></div>
      <textarea className="written-editor" value={answer} onChange={event=>setAnswer(event.target.value)} maxLength={5000} placeholder="Write a structured interview answer in your own words…" aria-label="Written interview answer" />
      <div className="editor-footer"><span className="muted">Minimum 30 characters. Evaluation may take several seconds.</span><button className="button button-primary" onClick={evaluate} disabled={busy||answer.trim().length<30}>{busy?"Evaluating…":"Evaluate answer"}</button></div>
      {error&&<p className="runner-message runner-error" role="alert">{error}</p>}
    </section>
    {response?.status==="failed"&&<section className="panel written-failure" aria-live="polite"><h2>Answer saved</h2><p className="muted">{response.failureReason}</p><button className="button" onClick={retry} disabled={busy}>{busy?"Retrying…":"Retry evaluation"}</button></section>}
    {response?.status==="evaluated"&&<section className="written-evaluation" aria-live="polite">
      <div className="written-score-grid"><ScoreCard label="Overall" value={response.overallScore}/><ScoreCard label="Accuracy" value={response.accuracyScore}/><ScoreCard label="Completeness" value={response.completenessScore}/><ScoreCard label="Clarity" value={response.clarityScore}/></div>
      <article className="panel feedback-card"><p className="eyebrow">AI feedback</p><h2>Evaluation</h2><p>{response.feedback}</p><div className="feedback-columns"><div><h3>What you covered well</h3><ul>{response.strengths.map(item=><li key={item}>{item}</li>)}</ul></div><div><h3>What is missing</h3><ul>{response.missingConcepts.map(item=><li key={item}>{item}</li>)}</ul></div></div></article>
      <article className="panel feedback-card"><p className="eyebrow">Example improvement</p><h2>A stronger answer</h2><p className="improved-answer">{response.improvedAnswer}</p></article>
      <article className="panel feedback-card"><p className="eyebrow">Next steps</p><h2>Topics to revise</h2><ul>{response.recommendations.map(item=><li key={item}>{item}</li>)}</ul></article>
    </section>}
  </div>;
}
