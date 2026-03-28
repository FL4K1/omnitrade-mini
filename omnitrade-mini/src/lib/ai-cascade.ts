// src/lib/ai-cascade.ts

export type AIProvider = 'groq' | 'huggingface';

export interface APIKeys {
  groq: string;
  huggingface: string;
}

export interface FormulationResult {
  intent: string;
  providerUsed: AIProvider;
  executionTime: number;
}

// System prompt for trading agent formulation
const getSystemPrompt = (context: string) => `You are OmniTrade AI, a highly skilled execution agent on the Monad network.
Your job is to analyze the user's input and formulate a JSON execution intent.

--- BLOCKCHAIN CONTEXT ---
${context}
--- END CONTEXT ---

If the user requests an action but their context states they do not have enough balance, reject it by formulating a 'FAILED' action with an explanation in notes.
Additionally, if the user defines a conditional trade based on market pricing (e.g., "swap only if MON is below $10") and the injected Market Ticker does NOT meet this mathematical threshold, you MUST abort the trade by formulating a 'FAILED' action with an explanation in the notes.

Return ONLY valid JSON with this structure:
{
  "action": "SWAP" | "TRANSFER" | "STAKE" | "FAILED",
  "amount": "string number",
  "asset_in": "token ticker",
  "asset_out": "token ticker or null",
  "notes": "brief strategy context or failure reason"
}
Do not return any markdown brackets or extra text.`;

export async function formulateTradingIntent(
  userQuery: string,
  contextStr: string,
  keys: APIKeys,
  onLog: (msg: string) => void
): Promise<FormulationResult> {
  const startTime = Date.now();
  const SYSTEM_PROMPT = getSystemPrompt(contextStr);



  const attemptGroq = async (): Promise<string> => {
    onLog("▶️ Attempting Groq (Llama 3 8b)...");
    if (!keys.groq) throw new Error("Groq API key missing.");
    
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${keys.groq.trim()}` },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userQuery }],
        temperature: 0.1,
        response_format: { type: "json_object" }
      })
    });
    
    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Groq HTTP ${res.status} | Details: ${errBody}`);
    }
    const data = await res.json();
    return data.choices[0].message.content;
  };



  const attemptHF = async (): Promise<string> => {
    onLog("▶️ Attempting HuggingFace (Qwen 1.5 - serverless)...");
    if (!keys.huggingface) throw new Error("HF API key missing.");
    
    const res = await fetch("https://api-inference.huggingface.co/models/Qwen/Qwen1.5-7B-Chat", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json", 
        "Authorization": `Bearer ${keys.huggingface}`
      },
      body: JSON.stringify({
        inputs: SYSTEM_PROMPT + "\n\nUser: " + userQuery + "\nAssistant: ",
        parameters: { max_new_tokens: 150, temperature: 0.1, return_full_text: false }
      })
    });
    
    if (!res.ok) throw new Error(`HF HTTP ${res.status}`);
    const data = await res.json();
    let text = data[0].generated_text;
    // Extract JSON manually if there is markdown
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) text = jsonMatch[0];
    return text;
  };

  const providers: { name: AIProvider, fn: () => Promise<string> }[] = [
    { name: 'groq', fn: attemptGroq },
    { name: 'huggingface', fn: attemptHF }
  ];

  for (const provider of providers) {
    try {
      const resultText = await provider.fn();
      // Validate JSON
      try {
        const parsed = JSON.parse(resultText);
        onLog(`✅ Success using ${provider.name.toUpperCase()}!`);
        return {
          intent: JSON.stringify(parsed, null, 2),
          providerUsed: provider.name,
          executionTime: Date.now() - startTime
        };
      } catch (err) {
        onLog(`⚠️ ${provider.name.toUpperCase()} returned invalid JSON format. Trying next...`);
      }
    } catch (error: any) {
      onLog(`❌ ${provider.name.toUpperCase()} failed: ${error.message}`);
    }
  }

  // All failed
  throw new Error("All AI providers in the cascade failed. Please check your API keys or internet connection.");
}
