// AgentRunner
// buildGlmRuntimConfig
// createGLmModelProvider
// createGlmRunner
// to textoutput
// isdirectmodule

import z from "zod";

/**
 * 조드 오브젝트 선언
 */
const ImagePromptPrameters = z.object({
  prompt: z.string(),
})

/**
 * 조드 오브젝트 인풋
 */
type ImagePromptInput = z.infer<typeof ImagePromptPrameters>


/**
 * FunctionTool asToll 사용으로 agent를 tool로 변경하여 
 * 독립 컨텍스트로서 AGent 사용 
 */