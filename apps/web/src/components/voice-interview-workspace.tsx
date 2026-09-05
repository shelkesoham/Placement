"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { completeVoiceInterviewAction, saveVoiceAnswerAction } from "@/app/voice/actions";
import type { VoiceInterviewSession } from "@/lib/api/server";
import { ProctoringMonitor } from "./proctoring-monitor";

type InterviewPhase = "ready" | "speaking" | "listening" | "review" | "evaluating" | "completed";
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function levelLabel(level: VoiceInterviewSession["level"]) {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export function VoiceInterviewWorkspace({ initialSession }: { initialSession: VoiceInterviewSession }) {
  const firstPendingIndex = initialSession.questions.findIndex((question) => !question.answer);
  const [session, setSession] = useState(initialSession);
  const [index, setIndex] = useState(firstPendingIndex >= 0 ? firstPendingIndex : 0);
  const [transcript, setTranscript] = useState("");
  const [durationSeconds, setDurationSeconds] = useState(1);
  const [phase, setPhase] = useState<InterviewPhase>(initialSession.status === "completed" ? "completed" : "ready");
  const [message, setMessage] = useState(initialSession.answeredCount ? "Resume when you are ready." : "The interviewer is ready.");
  const [showQuestion, setShowQuestion] = useState(false);
  const [pending, startTransition] = useTransition();
  const startedAt = useRef<number | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const question = session.questions[index];

  const metrics = useMemo(() => {
    const words = transcript.trim() ? transcript.trim().split(/\s+/) : [];
    const fillers = transcript.match(/\b(um+|uh+|like|basically|actually|you know)\b/gi) ?? [];
    return { wordCount: words.length, fillerCount: fillers.length, durationSeconds };
  }, [durationSeconds, transcript]);

  useEffect(() => () => {
    recognition.current?.stop();
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
    }
    window.speechSynthesis?.cancel();
  }, []);

  function captureDuration() {
    if (startedAt.current) setDurationSeconds(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
    startedAt.current = null;
  }

  function startListening() {
    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setShowQuestion(true);
      setPhase("review");
      setMessage("Live recognition is unavailable. Type your answer, then submit it.");
      return;
    }

    const instance = new Recognition();
    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = "en-IN";
    instance.onresult = (event) => setTranscript(Array.from(event.results).map((result) => result[0].transcript).join(" "));
    instance.onerror = () => {
      captureDuration();
      recognition.current = null;
      setPhase("review");
      setMessage("Listening stopped. Review or edit the transcript, then submit it.");
    };
    instance.onend = () => {
      captureDuration();
      recognition.current = null;
      setPhase("review");
    };
    recognition.current = instance;
    startedAt.current = Date.now();
    instance.start();
    setPhase("listening");
    setMessage("Listening to your answer…");
  }

  function speakQuestion(target: VoiceInterviewSession["questions"][number], introduction: string) {
    recognition.current?.stop();
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
    }
    window.speechSynthesis.cancel();
    setShowQuestion(false);
    setPhase("speaking");
    setMessage("The interviewer is asking the question…");
    const nextUtterance = new SpeechSynthesisUtterance(`${introduction} ${target.prompt}`);
    utterance.current = nextUtterance;
    nextUtterance.lang = "en-IN";
    nextUtterance.rate = 0.95;
    nextUtterance.onend = () => {
      utterance.current = null;
      startListening();
    };
    nextUtterance.onerror = () => {
      utterance.current = null;
      setShowQuestion(true);
      setPhase("review");
      setMessage("Voice playback is unavailable. Read the question and type your answer.");
    };
    window.speechSynthesis.speak(nextUtterance);
  }

  function skipQuestionAudio() {
    if (utterance.current) {
      utterance.current.onend = null;
      utterance.current.onerror = null;
      utterance.current = null;
    }
    window.speechSynthesis.cancel();
    startListening();
  }

  function beginInterview() {
    if (!question) return;
    const introduction = session.answeredCount === 0
      ? `Welcome to your ${levelLabel(session.level)} ${session.roleName} interview. I will ask five questions, one at a time. Here is question one.`
      : `Welcome back. Let us continue with question ${question.position}.`;
    speakQuestion(question, introduction);
  }

  function stopListening() {
    captureDuration();
    recognition.current?.stop();
    setPhase("review");
    setMessage("Review the transcript, then submit your answer.");
  }

  function submitAnswer() {
    if (!question) return;
    captureDuration();
    recognition.current?.stop();
    setPhase("evaluating");
    setMessage("Evaluating your answer…");
    startTransition(async () => {
      const result = await saveVoiceAnswerAction({ sessionId: session.id, questionId: question.id, transcript, ...metrics });
      if (!result.ok) {
        setPhase("review");
        setMessage(result.message);
        return;
      }

      if (result.session.answeredCount === result.session.questionCount) {
        const completed = await completeVoiceInterviewAction(session.id);
        if (!completed.ok) {
          setSession(result.session);
          setPhase("review");
          setMessage(completed.message);
          return;
        }
        setSession(completed.session);
        setPhase("completed");
        setMessage("Interview completed. Your answers and scores are ready.");
        const goodbye = new SpeechSynthesisUtterance("Thank you. Your interview is complete. You can now review your results.");
        goodbye.lang = "en-IN";
        window.speechSynthesis.speak(goodbye);
        return;
      }

      const nextIndex = result.session.questions.findIndex((item) => !item.answer);
      const nextQuestion = result.session.questions[nextIndex];
      setSession(result.session);
      setIndex(nextIndex);
      setTranscript("");
      setDurationSeconds(1);
      setMessage("Moving to the next question…");
      speakQuestion(nextQuestion, `Thank you. Here is question ${nextQuestion.position}.`);
    });
  }

  if (!question) return <p>No interview questions are available.</p>;

  if (phase === "completed") {
    return (
      <section className="voice-complete panel">
        <p className="eyebrow">Interview complete · {levelLabel(session.level)}</p>
        <h1>Your voice interview results</h1>
        <div className="voice-result-list">
          {session.questions.map((item) => (
            <article key={item.id}>
              <span>Question {item.position}</span>
              <strong>{item.answer?.overallScore === null || item.answer?.overallScore === undefined ? "Not scored" : `${item.answer.overallScore}%`}</strong>
              <p>{item.answer?.feedback ?? "Evaluation unavailable."}</p>
            </article>
          ))}
        </div>
        <div className="button-row"><Link className="button button-primary" href="/voice?new=1">Start another interview</Link><Link className="button" href="/dashboard">Return to dashboard</Link></div>
      </section>
    );
  }

  return (
    <div className="voice-layout voice-agent-layout">
      <aside>
        <ProctoringMonitor contextType="voice" contextId={session.id} />
        <section className="voice-session-card panel">
          <p className="eyebrow">Session</p>
          <strong>{session.roleName}</strong>
          <span>{levelLabel(session.level)} level</span>
          <span>{session.answeredCount} of {session.questionCount} answered</span>
          <Link href="/voice?new=1">Change level</Link>
        </section>
      </aside>

      <section className="voice-question voice-agent panel">
        <div className={`voice-agent-orb voice-agent-orb-${phase}`} aria-hidden="true"><span /><span /><span /></div>
        <p className="eyebrow">Voice interviewer · Question {question.position} of {session.questionCount}</p>
        <h1>{phase === "ready" ? "Ready to begin?" : phase === "speaking" ? "Interviewer speaking" : phase === "listening" ? "Your answer" : phase === "evaluating" ? "Evaluating answer" : "Review your answer"}</h1>
        <p className="voice-agent-status" aria-live="polite">{message}</p>

        {showQuestion ? (
          <div className="voice-revealed-question"><strong>{question.title}</strong><p>{question.prompt}</p><small>{question.guidance}</small></div>
        ) : (
          phase !== "ready" && <button className="text-button" type="button" onClick={() => setShowQuestion(true)}>Show question text</button>
        )}

        {phase === "ready" ? (
          <button className="button button-primary voice-main-action" type="button" onClick={beginInterview}>{session.answeredCount ? "Continue voice interview" : "Begin voice interview"}</button>
        ) : (
          <>
            <textarea className="written-editor" value={transcript} onChange={(event) => setTranscript(event.target.value)} disabled={phase === "speaking" || phase === "evaluating"} placeholder={phase === "listening" ? "Your live transcript will appear here…" : "Review or type your answer here…"} />
            <div className="voice-metrics"><span>{metrics.wordCount} words</span><span>{metrics.fillerCount} filler words</span><span>{metrics.durationSeconds}s</span></div>
            <div className="button-row">
              {phase === "speaking" && <button className="button" type="button" onClick={skipQuestionAudio}>Skip to answer</button>}
              {phase === "listening" && <button className="button" type="button" onClick={stopListening}>Finish speaking</button>}
              {phase === "review" && <button className="button" type="button" onClick={() => speakQuestion(question, "I will repeat the question.")}>Repeat question</button>}
              <button className="button button-primary" type="button" disabled={pending || phase === "speaking" || phase === "listening" || phase === "evaluating" || transcript.trim().length < 30} onClick={submitAnswer}>{phase === "evaluating" ? "Evaluating…" : "Submit and continue"}</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
