"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { completeOnboarding } from "@/app/onboarding/actions";
import type { Profile, Role } from "@/lib/api/server";
import {
  experienceLevels,
  initialOnboardingState,
  programmingLanguages,
} from "@/lib/onboarding";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button className="button button-primary" disabled={pending} type="submit">
      {pending ? "Saving your profile…" : "Continue to dashboard"}
    </button>
  );
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="error-text">{messages[0]}</p>;
}

export function OnboardingForm({
  roles,
  profile,
}: {
  roles: Role[];
  profile?: Profile;
}) {
  const [state, formAction] = useActionState(
    completeOnboarding,
    initialOnboardingState,
  );

  return (
    <form action={formAction} className="form-grid" noValidate>
      <div className="field field-full">
        <label htmlFor="displayName">What should we call you?</label>
        <input
          id="displayName"
          name="displayName"
          defaultValue={profile?.displayName ?? ""}
          autoComplete="name"
          maxLength={120}
          required
        />
        <FieldError messages={state.fieldErrors?.displayName} />
      </div>

      <div className="field">
        <label htmlFor="experienceLevel">Current level</label>
        <select
          id="experienceLevel"
          name="experienceLevel"
          defaultValue={profile?.experienceLevel ?? "beginner"}
        >
          {experienceLevels.map((level) => (
            <option key={level.value} value={level.value}>
              {level.label} — {level.hint}
            </option>
          ))}
        </select>
        <FieldError messages={state.fieldErrors?.experienceLevel} />
      </div>

      <div className="field">
        <label htmlFor="targetRoleId">Target role</label>
        <select
          id="targetRoleId"
          name="targetRoleId"
          defaultValue={profile?.targetRoleId ?? roles[0]?.id}
          required
        >
          {roles.map((role) => (
            <option key={role.id} value={role.id}>{role.name}</option>
          ))}
        </select>
        <FieldError messages={state.fieldErrors?.targetRoleId} />
      </div>

      <div className="field">
        <label htmlFor="primaryLanguage">Primary language</label>
        <select
          id="primaryLanguage"
          name="primaryLanguage"
          defaultValue={profile?.primaryLanguage ?? "Python"}
        >
          {programmingLanguages.map((language) => (
            <option key={language} value={language}>{language}</option>
          ))}
        </select>
        <FieldError messages={state.fieldErrors?.primaryLanguage} />
      </div>

      <div className="field">
        <label htmlFor="weeklyGoalMinutes">Weekly practice goal</label>
        <select
          id="weeklyGoalMinutes"
          name="weeklyGoalMinutes"
          defaultValue={profile?.weeklyGoalMinutes ?? 180}
        >
          <option value="120">2 hours</option>
          <option value="180">3 hours</option>
          <option value="300">5 hours</option>
          <option value="420">7 hours</option>
          <option value="600">10 hours</option>
        </select>
        <FieldError messages={state.fieldErrors?.weeklyGoalMinutes} />
      </div>

      <div className="field field-full">
        {state.message ? <p className="error-text" role="alert">{state.message}</p> : null}
        <SubmitButton />
      </div>
    </form>
  );
}
