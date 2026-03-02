export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}
export declare class AppService {
    private readonly logger;
    private readonly logFilePath;
    private readonly baseUrl;
    private readonly apiKey;
    private readonly modelName;
    private writeLog;
    streamChat(messages: ChatMessage[], signal: AbortSignal): AsyncGenerator<string, void, unknown>;
}
