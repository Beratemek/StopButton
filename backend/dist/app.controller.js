"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AppController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppController = void 0;
const common_1 = require("@nestjs/common");
const app_service_1 = require("./app.service");
let AppController = AppController_1 = class AppController {
    appService;
    logger = new common_1.Logger(AppController_1.name);
    constructor(appService) {
        this.appService = appService;
    }
    async chatStream(body, req, res) {
        this.logger.log(`İstek alındı — ${body.messages.length} mesaj`);
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders();
        const abortController = new AbortController();
        const abortAll = () => {
            if (!abortController.signal.aborted) {
                this.logger.warn('🛑 ABORT tetiklendi → Service katmanına sinyal gönderiliyor');
                abortController.abort();
            }
        };
        req.on('close', abortAll);
        req.on('aborted', abortAll);
        res.on('close', abortAll);
        if (req.socket) {
            req.socket.on('close', abortAll);
        }
        try {
            const stream = this.appService.streamChat(body.messages, abortController.signal);
            for await (const token of stream) {
                if (abortController.signal.aborted || res.writableEnded)
                    break;
                res.write(`data: ${JSON.stringify({ token })}\n\n`);
            }
            if (!res.writableEnded) {
                res.write('data: [DONE]\n\n');
                res.end();
            }
        }
        catch (error) {
            if (error.name === 'AbortError' || abortController.signal.aborted) {
                this.logger.warn('Hard Stop başarılı — tüm kaynaklar serbest.');
            }
            else {
                this.logger.error('Hata:', error.message);
                if (!res.headersSent) {
                    res.status(500).json({ error: error.message });
                    return;
                }
            }
            if (!res.writableEnded)
                res.end();
        }
    }
};
exports.AppController = AppController;
__decorate([
    (0, common_1.Post)('chat'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "chatStream", null);
exports.AppController = AppController = AppController_1 = __decorate([
    (0, common_1.Controller)('api'),
    __metadata("design:paramtypes", [app_service_1.AppService])
], AppController);
//# sourceMappingURL=app.controller.js.map