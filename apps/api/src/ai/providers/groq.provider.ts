import { OpenAiCompatibleProviderAdapter } from "./openai-compatible.provider";

export class GroqProviderAdapter extends OpenAiCompatibleProviderAdapter {
  constructor() {
    super({
      id: "groq",
      endpointUrl: "https://api.groq.com/openai/v1/chat/completions",
      defaultModel: "openai/gpt-oss-120b",
    });
  }
}
