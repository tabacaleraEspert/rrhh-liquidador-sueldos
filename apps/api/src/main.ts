import 'dotenv/config'
import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger'
import { AppModule } from './app.module.js'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)

  app.use(helmet())
  app.setGlobalPrefix('api')
  app.use(cookieParser())

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )

  app.enableCors({
    origin: process.env.WEB_URL ?? 'http://localhost:5174',
    credentials: true,
  })

  const port = process.env.PORT ?? 3001

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Liquidador de Sueldos — Espert SA')
      .setDescription('API REST para liquidación automática de sueldos')
      .setVersion('0.1')
      .addCookieAuth('access_token', { type: 'apiKey', in: 'cookie', name: 'access_token' }, 'session')
      .build()
    const document = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    })
    console.log(`📖 Swagger en http://localhost:${port}/api/docs`)
  }

  await app.listen(port)
  console.log(`🚀 API corriendo en http://localhost:${port}/api`)
}
bootstrap()
