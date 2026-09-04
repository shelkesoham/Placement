import { afterEach, describe, expect, it, vi } from "vitest";
import { AiEvaluationUnavailableError, OpenAiCompatibleWrittenEvaluator } from "./services/written-evaluator.js";

const input={title:"Indexes",prompt:"Explain an index",guidance:"Cover trade-offs",referenceAnswer:"Indexes speed reads and cost writes",rubric:"Accuracy and completeness",studentAnswer:"An index helps locate rows and costs storage and write time."};

describe("OpenAiCompatibleWrittenEvaluator",()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it("validates a structured model evaluation",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({accuracyScore:80,completenessScore:70,clarityScore:90,strengths:["Explains lookup benefit"],missingConcepts:["Selectivity"],feedback:"A sound start.",improvedAnswer:"An index is an auxiliary structure that improves selected reads while adding write and storage cost.",recommendations:["Review composite indexes"]})}}]}),{status:200,headers:{"content-type":"application/json"}})));
    const evaluator=new OpenAiCompatibleWrittenEvaluator("https://example.test/v1","secret","test-model");
    await expect(evaluator.evaluate(input)).resolves.toMatchObject({accuracyScore:80,clarityScore:90});
  });
  it("fails safely when credentials are absent",async()=>{
    const evaluator=new OpenAiCompatibleWrittenEvaluator(undefined,undefined,"test-model");
    await expect(evaluator.evaluate(input)).rejects.toBeInstanceOf(AiEvaluationUnavailableError);
  });
});
