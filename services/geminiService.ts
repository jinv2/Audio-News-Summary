
import { GoogleGenAI, Modality } from "@google/genai";

// Ensure the API key is available, but do not handle the UI for it.
if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Summarizes the provided article text using Gemini.
 * @param articleText The text of the article to summarize.
 * @returns A promise that resolves to the summarized text.
 */
export const summarizeArticle = async (articleText: string): Promise<string> => {
    const model = 'gemini-2.5-flash';
    const prompt = `You are an expert news summarizer. Your task is to create a concise, easy-to-understand summary of the following news article. The summary should be neutral, objective, and presented as a script for an audio news reader. It should be approximately 150 words.

    Article:
    ---
    ${articleText}
    ---
    
    Audio Summary Script:`;

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
        });
        return response.text.trim();
    } catch (error) {
        console.error("Error in summarizeArticle:", error);
        throw new Error("Failed to generate summary.");
    }
};

/**
 * Converts text to speech using the Gemini TTS model.
 * @param text The text to convert to speech.
 * @returns A promise that resolves to the Base64 encoded audio data.
 */
export const generateSpeech = async (text: string): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' }, // A clear, professional voice
                    },
                },
            },
        });
        
        const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        
        if (!audioData) {
            throw new Error("No audio data received from the API.");
        }

        return audioData;

    } catch (error) {
        console.error("Error in generateSpeech:", error);
        throw new Error("Failed to generate speech.");
    }
};
