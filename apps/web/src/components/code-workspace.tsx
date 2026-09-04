"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CodingLanguage, CodingSubmission } from "@/lib/api/server";
import { pollSubmissionAction, submitCodeAction } from "@/app/coding/actions";

const labels: Record<CodingLanguage,string> = {python:"Python 3.11",javascript:"JavaScript (Node 20)",java:"Java 17",cpp:"C++ 14"};
const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => <div className="code-editor-loading">Loading editor…</div>,
});
const pending = new Set(["queued","processing"]);
const statusLabel = (value:string) => value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export function CodeWorkspace({problemId,starters}:{problemId:string;starters:Record<CodingLanguage,string>}) {
  const [language,setLanguage] = useState<CodingLanguage>("python");
  const codeByLanguage = useRef<Record<CodingLanguage,string>>({...starters});
  const [sourceCode,setSourceCode] = useState(starters.python ?? "");
  const [submission,setSubmission] = useState<CodingSubmission|null>(null);
  const [error,setError] = useState<string|null>(null);
  const [busy,setBusy] = useState(false);

  function changeLanguage(next:CodingLanguage) {
    codeByLanguage.current[language]=sourceCode;
    setLanguage(next); setSourceCode(codeByLanguage.current[next] ?? "");
    setSubmission(null); setError(null);
  }

  async function run() {
    setBusy(true); setError(null); setSubmission(null);
    const result=await submitCodeAction({problemId,language,sourceCode});
    if(!result.ok){setError(result.message);setBusy(false);return;}
    let current=result.submission; setSubmission(current);
    for(let attempt=0;attempt<30 && pending.has(current.status);attempt++){
      await new Promise(resolve=>setTimeout(resolve,1500));
      const polled=await pollSubmissionAction(current.id);
      if(!polled.ok){setError(polled.message);break;}
      current=polled.submission;setSubmission(current);
    }
    if(pending.has(current.status))setError("Execution is taking longer than expected. Submit again in a moment.");
    setBusy(false);
  }

  return <section className="code-workspace panel">
    <div className="editor-toolbar">
      <div><p className="eyebrow">Code editor</p><h2>Your solution</h2></div>
      <label>Language<span className="sr-only">Select language</span><select value={language} onChange={event=>changeLanguage(event.target.value as CodingLanguage)}>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    <div className="code-editor" aria-label="Solution source code">
      <MonacoEditor
        height="520px"
        language={language === "cpp" ? "cpp" : language}
        theme="vs-dark"
        value={sourceCode}
        onChange={value => setSourceCode(value ?? "")}
        options={{fontSize:14,minimap:{enabled:false},automaticLayout:true,scrollBeyondLastLine:false,tabSize:2,padding:{top:16},wordWrap:"on"}}
      />
    </div>
    <div className="editor-footer"><span className="muted">Hidden tests run securely through Judge0.</span><button className="button button-primary" disabled={busy||!sourceCode.trim()} onClick={run}>{busy?"Running tests…":"Run & submit"}</button></div>
    {error&&<p className="runner-message runner-error" role="alert">{error}</p>}
    {submission&&<div className={`runner-result status-${submission.status}`} aria-live="polite">
      <div><strong>{statusLabel(submission.status)}</strong><span>{submission.passedTests}/{submission.totalTests} tests passed</span></div>
      <div><span>Time</span><strong>{submission.time ? `${submission.time}s` : "—"}</strong></div>
      <div><span>Memory</span><strong>{submission.memory ? `${submission.memory} KB` : "—"}</strong></div>
      {submission.errorOutput&&<pre>{submission.errorOutput}</pre>}
    </div>}
  </section>;
}
