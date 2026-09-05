import "server-only";
import type { OnboardingInput } from "@/lib/onboarding";
import { buildApiHeaders } from "./request-headers";

export type Role = {
  id: string;
  slug: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Profile = OnboardingInput & {
  authUserId: string;
  onboardingCompletedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type DashboardLearner = {
  displayName: string;
  experienceLevel: "beginner" | "intermediate" | "advanced";
  primaryLanguage: string;
  weeklyGoalMinutes: number;
  roleName: string;
};

export type AssessmentOption = {
  id: string;
  text: string;
  position: number;
};

export type AssessmentQuestion = {
  id: string;
  prompt: string;
  difficulty: "easy" | "medium" | "hard";
  skillName: string;
  position: number;
  selectedOptionId: string | null;
  options: AssessmentOption[];
};

export type AssessmentSession = {
  id: string;
  status: "in_progress" | "completed" | "abandoned";
  roleName: string;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  questionCount: number;
  answeredCount: number;
  questions: AssessmentQuestion[];
};

export type AssessmentSkillScore = {
  skillId: string;
  skillName: string;
  correctAnswers: number;
  totalQuestions: number;
  percentage: number;
  roleWeight: number;
};

export type AssessmentRecommendation = {
  skillId: string;
  skillName: string;
  priority: number;
  level: "focus" | "practice" | "maintain";
  title: string;
  description: string;
};

export type AssessmentResult = {
  sessionId: string;
  roleName: string;
  correctAnswers: number;
  answeredQuestions: number;
  totalQuestions: number;
  percentage: number;
  generatedAt: string;
  skillScores: AssessmentSkillScore[];
  recommendations: AssessmentRecommendation[];
};

export type AssessmentHistoryItem = {
  sessionId: string;
  roleName: string;
  correctAnswers: number;
  totalQuestions: number;
  percentage: number;
  generatedAt: string;
};

export type AssessmentProgress = {
  summary: {
    completedAssessments: number;
    averagePercentage: number;
    bestPercentage: number;
    latestPercentage: number | null;
    changeFromPrevious: number | null;
  };
  latestSkillScores: AssessmentSkillScore[];
  nextRecommendation: AssessmentRecommendation | null;
  history: AssessmentHistoryItem[];
};

export type CodingLanguage = "python" | "javascript" | "java" | "cpp";
export type CodingSubmission = {
  id: string; problemId: string; language: CodingLanguage; status: string;
  passedTests: number; totalTests: number; time: string | null; memory: number | null;
  errorOutput: string | null; createdAt: string; completedAt: string | null;
};
export type CodingProblemListItem = {
  id: string; slug: string; title: string; summary: string;
  difficulty: "easy" | "medium" | "hard"; skillName: string; latestStatus: string | null;
};
export type CodingProblem = CodingProblemListItem & {
  statement: string; inputFormat: string; outputFormat: string; constraints: string;
  samples: Array<{ input: string; expectedOutput: string }>;
  starters: Record<CodingLanguage, string>;
  recentSubmissions: CodingSubmission[];
};

export type WrittenResponse = {
  id:string; questionId:string; status:"pending"|"evaluated"|"failed"; answer:string;
  overallScore:number|null; accuracyScore:number|null; completenessScore:number|null; clarityScore:number|null;
  strengths:string[]; missingConcepts:string[]; feedback:string|null; improvedAnswer:string|null;
  recommendations:string[]; failureReason:string|null; createdAt:string; evaluatedAt:string|null;
};
export type WrittenQuestionListItem = {
  id:string; slug:string; title:string; prompt:string; guidance:string;
  difficulty:"easy"|"medium"|"hard"; estimatedMinutes:number; skillName:string;
  latestScore:number|null; attemptCount:number;
};
export type WrittenQuestion = WrittenQuestionListItem & { recentResponses:WrittenResponse[] };
export type WrittenProgress = {
  completedResponses:number; averageScore:number; bestScore:number;
  history:Array<WrittenResponse & {questionTitle:string;questionSlug:string}>;
};
export type GenerationOptions={targetRole:string;experienceLevel:string;skills:Array<{id:string;name:string;description:string}>};
export type SafeGeneratedQuestion={type:"single_choice";id:string;prompt:string;options:Array<{id:string;text:string}>}|{type:"written";id:string;slug:string;title:string;prompt:string;guidance:string;estimatedMinutes:number};
export type QuestionGeneration={id:string;type:"single_choice"|"written";difficulty:"easy"|"medium"|"hard";focus:string|null;status:"pending"|"completed"|"failed";skillName:string;failureReason:string|null;answerCorrect:boolean|null;createdAt:string;completedAt:string|null;question:SafeGeneratedQuestion|null};
export type GeneratedMcqResult={correct:boolean;selectedOptionId:string;correctOptionId:string;explanation:string};
export type SkillProfileItem = {
  skillId:string; skillSlug:string; skillName:string; roleWeight:number; score:number|null;
  level:"no_evidence"|"foundation"|"developing"|"ready"|"strong";
  confidence:"none"|"low"|"medium"|"high";
  evidence:{assessmentScore:number|null;assessmentAttempts:number;codingScore:number|null;codingAttempts:number;codingProblemsAttempted:number;codingProblemsSolved:number;writtenScore:number|null;writtenResponses:number};
  nextAction:string;
};
export type SkillProfile = {
  roleName:string;
  summary:{overallScore:number|null;readiness:"Not measured"|"Foundation"|"Developing"|"Interview ready"|"Strong";measuredSkills:number;totalSkills:number;strongestSkill:string|null;prioritySkill:string|null};
  skills:SkillProfileItem[];
};
export type VoiceLevel="beginner"|"intermediate"|"advanced";
export type VoiceInterviewSession={id:string;roleName:string;level:VoiceLevel;status:string;startedAt:string;completedAt:string|null;questionCount:number;answeredCount:number;questions:Array<{id:string;title:string;prompt:string;guidance:string;position:number;answer:null|{transcript:string;durationSeconds:number;wordCount:number;fillerCount:number;overallScore:number|null;feedback:string|null}}>};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

function getApiConfiguration() {
  const url = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000";
  const key = process.env.INTERNAL_API_KEY;
  if (!key) throw new Error("INTERNAL_API_KEY must be configured.");
  return { url, key };
}

async function apiRequest<T>(path: string, userId: string, init?: RequestInit): Promise<T> {
  const { url, key } = getApiConfiguration();
  const response = await fetch(new URL(path, url), {
    ...init,
    cache: "no-store",
    headers: buildApiHeaders(userId, key, init),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: "Backend request failed" })) as { error?: string };
    throw new ApiError(response.status, payload.error ?? "Backend request failed");
  }
  return response.json() as Promise<T>;
}

export function getOnboardingData(userId: string) {
  return apiRequest<{ roles: Role[]; profile: Profile | null }>("/v1/onboarding", userId);
}

export function saveProfile(userId: string, input: OnboardingInput) {
  return apiRequest<{ profile: Profile }>("/v1/profile", userId, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function getDashboard(userId: string) {
  const response = await apiRequest<{ learner: DashboardLearner }>("/v1/dashboard", userId);
  return response.learner;
}

export async function getProgress(userId: string) {
  const response = await apiRequest<{ progress: AssessmentProgress }>("/v1/progress", userId);
  return response.progress;
}

export async function getCurrentAssessment(userId: string) {
  const response = await apiRequest<{ session: AssessmentSession | null }>(
    "/v1/assessments/current",
    userId,
  );
  return response.session;
}

export async function startAssessment(userId: string) {
  const response = await apiRequest<{ session: AssessmentSession }>("/v1/assessments", userId, {
    method: "POST",
  });
  return response.session;
}

export async function getAssessment(userId: string, sessionId: string) {
  const response = await apiRequest<{ session: AssessmentSession }>(
    `/v1/assessments/${sessionId}`,
    userId,
  );
  return response.session;
}

export async function getAssessmentResult(userId: string, sessionId: string) {
  const response = await apiRequest<{ result: AssessmentResult }>(
    `/v1/assessments/${sessionId}/result`,
    userId,
  );
  return response.result;
}

export function saveAssessmentAnswer(
  userId: string,
  sessionId: string,
  questionId: string,
  optionId: string,
) {
  return apiRequest<{ saved: true }>(
    `/v1/assessments/${sessionId}/answers/${questionId}`,
    userId,
    { method: "PUT", body: JSON.stringify({ optionId }) },
  );
}

export async function submitAssessment(userId: string, sessionId: string) {
  const response = await apiRequest<{ result: AssessmentResult }>(
    `/v1/assessments/${sessionId}/submit`,
    userId,
    { method: "POST" },
  );
  return response.result;
}

export async function getCodingProblems(userId: string) {
  const response = await apiRequest<{ problems: CodingProblemListItem[] }>("/v1/coding/problems", userId);
  return response.problems;
}

export async function getCodingProblem(userId: string, slug: string) {
  const response = await apiRequest<{ problem: CodingProblem }>(`/v1/coding/problems/${encodeURIComponent(slug)}`, userId);
  return response.problem;
}

export async function createCodingSubmission(userId: string, input: {problemId:string;language:CodingLanguage;sourceCode:string}) {
  const response = await apiRequest<{ submission: CodingSubmission }>("/v1/coding/submissions", userId, { method:"POST", body:JSON.stringify(input) });
  return response.submission;
}

export async function getCodingSubmission(userId: string, id: string) {
  const response = await apiRequest<{ submission: CodingSubmission }>(`/v1/coding/submissions/${id}`, userId);
  return response.submission;
}

export async function getWrittenQuestions(userId:string) {
  const response=await apiRequest<{questions:WrittenQuestionListItem[]}>("/v1/written/questions",userId);
  return response.questions;
}
export async function getWrittenQuestion(userId:string,slug:string) {
  const response=await apiRequest<{question:WrittenQuestion}>(`/v1/written/questions/${encodeURIComponent(slug)}`,userId);
  return response.question;
}
export async function createWrittenEvaluation(userId:string,input:{questionId:string;answer:string}) {
  const response=await apiRequest<{response:WrittenResponse}>("/v1/written/evaluations",userId,{method:"POST",body:JSON.stringify(input)});
  return response.response;
}
export async function retryWrittenEvaluation(userId:string,responseId:string) {
  const response=await apiRequest<{response:WrittenResponse}>(`/v1/written/responses/${responseId}/retry`,userId,{method:"POST"});
  return response.response;
}
export async function getWrittenProgress(userId:string) {
  const response=await apiRequest<{progress:WrittenProgress}>("/v1/written/progress",userId);
  return response.progress;
}
export async function getGenerationOptions(userId:string){const response=await apiRequest<{options:GenerationOptions}>("/v1/ai-questions/options",userId);return response.options;}
export async function getGenerationHistory(userId:string){const response=await apiRequest<{generations:QuestionGeneration[]}>("/v1/ai-questions/history",userId);return response.generations;}
export async function generateQuestion(userId:string,input:{skillId:string;type:"single_choice"|"written";difficulty:"easy"|"medium"|"hard";focus?:string}){const response=await apiRequest<{generation:QuestionGeneration}>("/v1/ai-questions/generate",userId,{method:"POST",body:JSON.stringify(input)});return response.generation;}
export async function answerGeneratedMcq(userId:string,questionId:string,optionId:string){const response=await apiRequest<{result:GeneratedMcqResult}>(`/v1/ai-questions/${questionId}/answer`,userId,{method:"POST",body:JSON.stringify({optionId})});return response.result;}
export async function getSkillProfile(userId:string){const response=await apiRequest<{profile:SkillProfile}>("/v1/skill-profile",userId);return response.profile;}
export async function getCurrentVoiceInterview(userId:string){const response=await apiRequest<{session:VoiceInterviewSession|null}>("/v1/voice/current",userId);return response.session;}
export async function startVoiceInterview(userId:string,level:VoiceLevel){const response=await apiRequest<{session:VoiceInterviewSession}>("/v1/voice/sessions",userId,{method:"POST",body:JSON.stringify({level})});return response.session;}
export async function getVoiceInterview(userId:string,id:string){const response=await apiRequest<{session:VoiceInterviewSession}>(`/v1/voice/sessions/${id}`,userId);return response.session;}
export async function saveVoiceAnswer(userId:string,id:string,input:{questionId:string;transcript:string;durationSeconds:number;wordCount:number;fillerCount:number}){const response=await apiRequest<{session:VoiceInterviewSession}>(`/v1/voice/sessions/${id}/answers`,userId,{method:"POST",body:JSON.stringify(input)});return response.session;}
export async function completeVoiceInterview(userId:string,id:string){const response=await apiRequest<{session:VoiceInterviewSession}>(`/v1/voice/sessions/${id}/complete`,userId,{method:"POST"});return response.session;}
export async function startProctoring(userId:string,input:{contextType:"assessment"|"voice";contextId:string;cameraEnabled:boolean}){const response=await apiRequest<{session:{id:string;status:string}}>("/v1/proctoring/sessions",userId,{method:"POST",body:JSON.stringify(input)});return response.session;}
export function logProctoringEvent(userId:string,id:string,input:{eventType:string;details?:Record<string,string|number|boolean>}){return apiRequest<{saved:true}>(`/v1/proctoring/sessions/${id}/events`,userId,{method:"POST",body:JSON.stringify(input)});}
export function endProctoring(userId:string,id:string){return apiRequest<{ended:true}>(`/v1/proctoring/sessions/${id}/end`,userId,{method:"POST"});}
