import { GoogleGenerativeAI } from "@google/generative-ai";

const SAFETY_SETTINGS = [
    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
];

export class GeminiService {
    constructor(apiKey) {
        if (!apiKey) throw new Error("API Key is required");
        this.genAI = new GoogleGenerativeAI(apiKey);
        // Default model, but can be overridden
        this.modelName = "gemini-1.5-flash";
        this.model = this.genAI.getGenerativeModel({
            model: this.modelName,
            safetySettings: SAFETY_SETTINGS
        });
    }

    setModel(modelName) {
        this.modelName = modelName;
        this.model = this.genAI.getGenerativeModel({
            model: modelName,
            safetySettings: SAFETY_SETTINGS
        });
    }

    async generateResponse(prompt, imageBase64 = null, history = []) {
        try {
            // Start chat with history
            const chat = this.model.startChat({
                history: history.map(msg => ({
                    role: msg.role === 'user' ? 'user' : 'model',
                    parts: [{ text: msg.text }]
                })),
                generationConfig: {
                    maxOutputTokens: 2000,
                },
            });

            // Prepare content parts
            const parts = [];
            if (imageBase64) {
                let mimeType = "image/jpeg";
                let base64Data = imageBase64;

                // Handle Data URL format (data:mime/type;base64,data)
                if (typeof imageBase64 === 'string' && imageBase64.startsWith('data:')) {
                    const matches = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
                    if (matches) {
                        mimeType = matches[1];
                        base64Data = matches[2];
                    }
                }

                parts.push({
                    inlineData: {
                        data: base64Data,
                        mimeType: mimeType
                    }
                });
            }
            parts.push({ text: prompt });

            const result = await chat.sendMessage(parts);
            const response = await result.response;
            return response.text();
        } catch (error) {
            console.error("Gemini API Error:", error);
            throw error;
        }
    }
}
