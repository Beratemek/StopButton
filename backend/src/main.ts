import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS açıyoruz (Next.js localhost:3000'den istek atabilmesi için)
  app.enableCors();

  await app.listen(3001);
}
bootstrap();
