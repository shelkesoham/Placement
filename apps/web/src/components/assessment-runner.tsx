"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { saveAnswerAction, submitAssessmentAction } from "@/app/assessment/actions";
import type { AssessmentSession } from "@/lib/api/server";
import { ProctoringMonitor } from "@/components/proctoring-monitor";

function formatTime(seconds: number | null) {
  if (seconds === null) return "Calculating…";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}

export function AssessmentRunner({ session }: { session: AssessmentSession }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      session.questions
        .filter((question) => question.selectedOptionId)
        .map((question) => [question.id, question.selectedOptionId!]),
    ),
  );
  const [saveMessage, setSaveMessage] = useState("All changes saved");
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isSubmitting, startSubmitting] = useTransition();

  useEffect(() => {
    const update = () => {
      setRemainingSeconds(Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000)));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session.expiresAt]);

  const currentQuestion = session.questions[currentIndex];
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  if (!currentQuestion) return <p>This assessment has no questions.</p>;

  function chooseAnswer(optionId: string) {
    setAnswers((current) => ({ ...current, [currentQuestion.id]: optionId }));
    setSaveMessage("Saving answer…");
    startSaving(async () => {
      const result = await saveAnswerAction({
        sessionId: session.id,
        questionId: currentQuestion.id,
        optionId,
      });
      setSaveMessage(result.ok ? "Answer saved" : result.message);
    });
  }

  function submit() {
    const unanswered = session.questionCount - answeredCount;
    const prompt = unanswered > 0
      ? `You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. Submit anyway?`
      : "Submit your assessment? You cannot change answers afterward.";
    if (!window.confirm(prompt)) return;
    startSubmitting(async () => submitAssessmentAction(session.id));
  }

  return (
    <div className="assessment-layout">
      <aside className="assessment-sidebar panel">
        <p className="eyebrow">{session.roleName}</p>
        <div className="timer" aria-live="polite">
          <span>Time remaining</span>
          <strong>{formatTime(remainingSeconds)}</strong>
        </div>
        <div className="assessment-progress-copy">
          <span>{answeredCount} of {session.questionCount} answered</span>
          <span>{Math.round((answeredCount / session.questionCount) * 100)}%</span>
        </div>
        <div className="assessment-progress" aria-hidden="true">
          <span style={{ width: `${(answeredCount / session.questionCount) * 100}%` }} />
        </div>
        <nav className="question-palette" aria-label="Assessment questions">
          {session.questions.map((question, index) => (
            <button
              aria-current={index === currentIndex ? "step" : undefined}
              className={`${answers[question.id] ? "answered " : ""}${index === currentIndex ? "current" : ""}`}
              key={question.id}
              onClick={() => setCurrentIndex(index)}
              type="button"
            >
              {question.position}
            </button>
          ))}
        </nav>
        <button className="button button-primary assessment-submit" disabled={isSubmitting} onClick={submit} type="button">
          {isSubmitting ? "Submitting…" : "Submit assessment"}
        </button>
      </aside>
      <ProctoringMonitor contextType="assessment" contextId={session.id} />

      <section className="question-card panel">
        <div className="question-meta">
          <span>Question {currentQuestion.position} of {session.questionCount}</span>
          <span>{currentQuestion.skillName}</span>
          <span>{currentQuestion.difficulty}</span>
        </div>
        <h1>{currentQuestion.prompt}</h1>

        <fieldset className="answer-options">
          <legend className="sr-only">Choose one answer</legend>
          {currentQuestion.options.map((option) => (
            <label className={answers[currentQuestion.id] === option.id ? "selected" : ""} key={option.id}>
              <input
                checked={answers[currentQuestion.id] === option.id}
                disabled={isSaving || isSubmitting || remainingSeconds === 0}
                name={`question-${currentQuestion.id}`}
                onChange={() => chooseAnswer(option.id)}
                type="radio"
                value={option.id}
              />
              <span className="option-letter">{String.fromCharCode(64 + option.position)}</span>
              <span>{option.text}</span>
            </label>
          ))}
        </fieldset>

        <footer className="question-footer">
          <button className="button" disabled={currentIndex === 0} onClick={() => setCurrentIndex((value) => value - 1)} type="button">
            Previous
          </button>
          <p className={saveMessage.includes("saved") ? "save-status" : "save-status save-warning"} aria-live="polite">
            {isSaving ? "Saving answer…" : saveMessage}
          </p>
          <button
            className="button button-primary"
            disabled={currentIndex === session.questions.length - 1}
            onClick={() => setCurrentIndex((value) => value + 1)}
            type="button"
          >
            Next
          </button>
        </footer>
      </section>
    </div>
  );
}
