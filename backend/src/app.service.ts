// ╔══════════════════════════════════════════════════════════════════╗
// ║  HARD STOP - HALKA 3: AI SERVİS KATMANI (NestJS + Qwen3)      ║
// ║  Bu dosya durdurma zincirinin ÜÇÜNCÜ ve SON halkasıdır.        ║
// ║  Controller'dan gelen AbortSignal burada AI API'nin             ║
// ║  fetch çağrısına bağlanır. abort() geldiğinde model durur.      ║
// ╚══════════════════════════════════════════════════════════════════╝
import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);
  private readonly logFilePath = path.join(process.cwd(), 'hard-stop-proof.log');

  // .env'den okunan AI API ayarları
  private readonly baseUrl = process.env.LOCAL_MODEL_BASE_URL;
  private readonly apiKey = process.env.LOCAL_MODEL_API_KEY;
  private readonly modelName = process.env.LOCAL_MODEL_NAME;

  /** Log dosyasına ve terminale zaman damgalı mesaj yazar */
  private writeLog(message: string) {
    const ts = new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3,
    });
    const line = `[${ts}] ${message}\n`;
    fs.appendFileSync(this.logFilePath, line, 'utf-8');
    this.logger.log(message);
  }

  /**
   * Ana stream metodu: Gerçek Qwen3 API'ye bağlanır.
   * OpenAI-compatible /chat/completions endpoint kullanır.
   */
  async *streamChat(
    messages: ChatMessage[],
    signal: AbortSignal,
  ): AsyncGenerator<string, void, unknown> {
    // Log dosyasını her istekte sıfırla
    fs.writeFileSync(this.logFilePath, '', 'utf-8');
    this.writeLog('════════════════════════════════════════');
    this.writeLog('  HARD STOP PROOF - YENİ İSTEK BAŞLADI');
    this.writeLog('════════════════════════════════════════');
    this.writeLog(`Model: ${this.modelName}`);
    this.writeLog(`Mesaj geçmişi: ${messages.length} mesaj`);

    let tokenCount = 0;

    try {
      // ┌─────────────────────────────────────────────────────────────┐
      // │ HARD STOP [1/3]: Signal'i AI API fetch'ine bağla            │
      // │ BU, TÜM MEKANİZMANIN EN KRİTİK SATIRIDIR.                   │
      // │ Controller'dan gelen signal buraya geçirilir.               │
      // │ abort() çağrıldığında bu fetch ANINDA ölür ve               │
      // │ Qwen3/Ollama sunucusu da bu isteği iptal eder.              │
      // │                                                             │
      // │ Gerçek LangChain kullanıyorsanız:                           │
      // │   chain.invoke({ input }, { signal: signal })               │
      // │ veya                                                        │
      // │   chain.stream({ input }, { signal: signal })               │
      // │ şeklinde aynı signal'i geçirirsiniz.                        │
      // └─────────────────────────────────────────────────────────────┘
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
        signal, // ← HARD STOP SİNYALİ DOĞRUDAN BURAYA BAĞLI
      });

      if (!response.ok) {
        const err = await response.text();
        this.writeLog(`[HATA] API ${response.status}: ${err}`);
        throw new Error(`API Hatası: ${response.status}`);
      }

      if (!response.body) throw new Error('API stream desteklemiyor');

      this.writeLog('[QWEN3] Stream başladı...');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        // ┌─────────────────────────────────────────────────────────┐
        // │ HARD STOP [2/3]: Her okuma döngüsünde signal kontrolü   │
        // │ Eğer abort zaten gelmiştiyse, reader.read() beklemeden  │
        // │ hemen çık. Bu, gereksiz beklemeyi önler.                │
        // └─────────────────────────────────────────────────────────┘
        if (signal.aborted) {
          this.writeLog(`[!! HARD STOP !!] ${tokenCount} token sonra İPTAL.`);
          this.writeLog('GPU/CPU serbest bırakıldı.');
          this.writeLog('════════════════════════════════════════\n');
          reader.cancel();
          return;
        }

        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });

        // OpenAI SSE formatını parse et: "data: {...}\n\n"
        for (const line of chunk.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data: ') || trimmed === 'data: [DONE]') continue;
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
          } catch { /* parse error */ }
        }
      }

      this.writeLog(`[QWEN3] Tamamlandı: ${tokenCount} token.`);
      this.writeLog('════════════════════════════════════════\n');

    } catch (err: any) {
      // ┌─────────────────────────────────────────────────────────────┐
      // │ HARD STOP [3/3]: AbortError yakalama                        │
      // │ fetch abort() ile kesildiğinde "AbortError" fırlatır.       │
      // │ Bu BEKLENEN bir durumdur, hata değildir.                    │
      // │ Log dosyasına yazarak kanıtlıyoruz.                         │
      // └─────────────────────────────────────────────────────────────┘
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
}
