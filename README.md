# AI Chatbot (Hard Stop Mekanizması)

Bu proje, kullanıcıdan gelen istekleri gerçek zamanlı olarak (stream) getiren ve "Durdur" butonuna basıldığında tüm üretimi (Frontend, Backend ve AI modeli) anında kesen bir mimariyi göstermek amacıyla hazırlanmıştır.

Proje iki ana modülden oluşur:
1. **Frontend (Next.js)**: Kullanıcı arayüzü ve `AbortController` mantığı.
2. **Backend (NestJS)**: İstemci kopmasını algılayan ve Qwen3 (veya Ollama) API'sine giden isteği anında kesen sunucu mantığı.

## Nasıl Çalıştırılır?

Aşağıdaki adımları sırasıyla uygulayın.

### 1. Backend'i Başlatın (NestJS)
1. Terminalde `backend` klasörüne girin:
   ```bash
   cd backend
   ```
2. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
3. Klasör içine bir `.env` dosyası oluşturun ve model API bilgilerinizi girin:
   ```env
   LOCAL_MODEL_BASE_URL=http://localhost:11434/v1
   LOCAL_MODEL_API_KEY=ollama
   LOCAL_MODEL_NAME=qwen3:1.7b
   ```
4. Sunucuyu başlatın:
   ```bash
   npm run start:dev
   ```

### 2. Frontend'i Başlatın (Next.js)
1. Yeni bir terminal açıp `frontend` klasörüne girin:
   ```bash
   cd frontend
   ```
2. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
3. Uygulamayı başlatın:
   ```bash
   npm run dev
   ```
4. Tarayıcınızda `http://localhost:3000` adresine gidin.

## Hard Stop Nasıl Test Edilir?
- Chat ekranından bir soru sorun (Örn: "Bana uzun bir hikaye anlat").
- Cevap karakter karakter akmaya (stream) başlayacaktır.
- Stream sırasında **Durdur (Kare)** butonuna aniden basın.
- Üretim o anki karakterde donacak ve arayüzde `Hard Stop — Üretim burada kesildi` belirecektir.
- Gerçekten durduğuna emin olmak için backend klasöründeki **`hard-stop-proof.log`** dosyasını açın. Dosyada `[!! HARD STOP !!]` logunu ve model tarafındaki bağlantının nasıl iptal edildiğini (AbortError) görebilirsiniz.

## Kod İncelemesi İçin Notlar
Eğer bu mantığı başka projelere (örneğin LangChain) entegre edecekseniz, aşağıdaki dosyalardaki `HARD STOP` ile başlayan analiz yorumlarını (**[1/5]**, **[2/3]** vb.) mutlaka okuyun:
- `frontend/src/app/page.tsx`
- `backend/src/app.controller.ts`
- `backend/src/app.service.ts`
