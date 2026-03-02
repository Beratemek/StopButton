// ╔══════════════════════════════════════════════════════════════════╗
// ║  HARD STOP - HALKA 2: BACKEND CONTROLLER (NestJS)              ║
// ║  Bu dosya durdurma zincirinin İKİNCİ halkasıdır.               ║
// ║  Frontend TCP'yi kopardığında buradaki req.on('close')          ║
// ║  tetiklenir ve Service katmanına sinyal gönderir.               ║
// ╚══════════════════════════════════════════════════════════════════╝
import { Controller, Post, Body, Req, Res, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppService, ChatMessage } from './app.service';

@Controller('api')
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly appService: AppService) {}

  @Post('chat')
  async chatStream(
    @Body() body: { messages: ChatMessage[] },
    @Req() req: Request,
    @Res() res: Response,
  ) {
    this.logger.log(`İstek alındı — ${body.messages.length} mesaj`);

    // SSE başlıkları — buffering'i tamamen kapat
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // ┌─────────────────────────────────────────────────────────────┐
    // │ HARD STOP [1/4]: flushHeaders() ile SSE bağlantısını aç     │
    // │ Bu OLMADAN Express yanıtı buffer'lar ve client disconnect   │
    // │ algılanmaz. Bu satır ŞART.                                  │
    // └─────────────────────────────────────────────────────────────┘
    res.flushHeaders();

    // ┌─────────────────────────────────────────────────────────────┐
    // │ HARD STOP [2/4]: Backend tarafı AbortController              │
    // │ Frontend'in signal'i buraya ulaşamaz (farklı process).      │
    // │ Bu yüzden backend KENDİ AbortController'ını oluşturur ve    │
    // │ bunu Service katmanına iletir.                               │
    // └─────────────────────────────────────────────────────────────┘
    const abortController = new AbortController();

    const abortAll = () => {
      if (!abortController.signal.aborted) {
        this.logger.warn('🛑 ABORT tetiklendi → Service katmanına sinyal gönderiliyor');
        abortController.abort();
      }
    };

    // ┌─────────────────────────────────────────────────────────────┐
    // │ HARD STOP [3/4]: Client disconnect algılama                  │
    // │ Frontend abort() çağırdığında TCP bağlantısı kopar.         │
    // │ Express bunu şu eventlerle bildirir:                        │
    // │   - req.on('close')    → istek kapatıldı                    │
    // │   - res.on('close')    → yanıt stream kapatıldı             │
    // │   - req.socket.close   → TCP soketi kapandı                 │
    // │ Hepsini dinliyoruz çünkü hangisinin tetikleneceği            │
    // │ ortama göre değişir.                                         │
    // └─────────────────────────────────────────────────────────────┘
    req.on('close', abortAll);
    req.on('aborted', abortAll);
    res.on('close', abortAll);
    if (req.socket) {
      req.socket.on('close', abortAll);
    }

    try {
      // ┌─────────────────────────────────────────────────────────────┐
      // │ HARD STOP [4/4]: Signal'i Service katmanına ilet            │
      // │ abortController.signal Service'e geçirilir.                 │
      // │ Frontend abort() → req.on('close') → abortController.abort()│
      // │ → signal.aborted = true → Service durur → AI API durur      │
      // └─────────────────────────────────────────────────────────────┘
      const stream = this.appService.streamChat(
        body.messages,
        abortController.signal,
      );

      for await (const token of stream) {
        if (abortController.signal.aborted || res.writableEnded) break;
        res.write(`data: ${JSON.stringify({ token })}\n\n`);
      }

      if (!res.writableEnded) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (error: any) {
      if (error.name === 'AbortError' || abortController.signal.aborted) {
        this.logger.warn('Hard Stop başarılı — tüm kaynaklar serbest.');
      } else {
        this.logger.error('Hata:', error.message);
        if (!res.headersSent) {
          res.status(500).json({ error: error.message });
          return;
        }
      }
      if (!res.writableEnded) res.end();
    }
  }
}
