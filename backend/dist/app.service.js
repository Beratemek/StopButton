"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var AppService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppService = void 0;
const common_1 = require("@nestjs/common");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
let AppService = AppService_1 = class AppService {
    logger = new common_1.Logger(AppService_1.name);
    logFilePath = path.join(process.cwd(), 'hard-stop-proof.log');
    baseUrl = process.env.LOCAL_MODEL_BASE_URL;
    apiKey = process.env.LOCAL_MODEL_API_KEY;
    modelName = process.env.LOCAL_MODEL_NAME;
    writeLog(message) {
        const ts = new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3,
        });
        const line = `[${ts}] ${message}\n`;
        fs.appendFileSync(this.logFilePath, line, 'utf-8');
        this.logger.log(message);
    }
    async *streamChat(messages, signal) {
        fs.writeFileSync(this.logFilePath, '', 'utf-8');
        this.writeLog('════════════════════════════════════════');
        this.writeLog('  HARD STOP PROOF - YENİ İSTEK BAŞLADI');
        this.writeLog('════════════════════════════════════════');
        this.writeLog(`Model: ${this.modelName}`);
        this.writeLog(`Mesaj geçmişi: ${messages.length} mesaj`);
        let tokenCount = 0;
        try {
            const response = await fetch(`${this.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${this.apiKey}`,
                },
                body: JSON.stringify({
                    model: this.modelName,
                    messages,
                    stream: true,
                    max_tokens: 4096,
                }),
                signal,
            });
            if (!response.ok) {
                const err = await response.text();
                this.writeLog(`[HATA] API ${response.status}: ${err}`);
                throw new Error(`API Hatası: ${response.status}`);
            }
            if (!response.body)
                throw new Error('API stream desteklemiyor');
            this.writeLog('[QWEN3] Stream başladı...');
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            while (true) {
                if (signal.aborted) {
                    this.writeLog(`[!! HARD STOP !!] ${tokenCount} token sonra İPTAL.`);
                    this.writeLog('GPU/CPU serbest bırakıldı.');
                    this.writeLog('════════════════════════════════════════\n');
                    reader.cancel();
                    return;
                }
                const { done, value } = await reader.read();
                if (done)
                    break;
                const chunk = decoder.decode(value, { stream: true });
                for (const line of chunk.split('\n')) {
                    const trimmed = line.trim();
                    if (!trimmed.startsWith('data: ') || trimmed === 'data: [DONE]')
                        continue;
                    try {
                        const json = JSON.parse(trimmed.slice(6));
                        const content = json.choices?.[0]?.delta?.content;
                        if (content) {
                            tokenCount++;
                            if (tokenCount % 10 === 0) {
                                this.writeLog(`[TOKEN #${tokenCount}] aktif üretim devam ediyor...`);
                            }
                            yield content;
                        }
                    }
                    catch { }
                }
            }
            this.writeLog(`[QWEN3] Tamamlandı: ${tokenCount} token.`);
            this.writeLog('════════════════════════════════════════\n');
        }
        catch (err) {
            if (err.name === 'AbortError' || signal.aborted) {
                this.writeLog(`[!! HARD STOP !!] ${tokenCount} token sonra FETCH İPTAL.`);
                this.writeLog('AI API bağlantısı kesildi. Model durdu.');
                this.writeLog('════════════════════════════════════════\n');
                return;
            }
            this.writeLog(`[HATA] ${err.message}`);
            throw err;
        }
    }
};
exports.AppService = AppService;
exports.AppService = AppService = AppService_1 = __decorate([
    (0, common_1.Injectable)()
], AppService);
//# sourceMappingURL=app.service.js.map