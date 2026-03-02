import type { Request, Response } from 'express';
import { AppService, ChatMessage } from './app.service';
export declare class AppController {
    private readonly appService;
    private readonly logger;
    constructor(appService: AppService);
    chatStream(body: {
        messages: ChatMessage[];
    }, req: Request, res: Response): Promise<void>;
}
