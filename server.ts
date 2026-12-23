import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_TEXT_LENGTH = 2000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));
  app.use(
    (
      err: { type?: string; status?: number } | undefined,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
        res.status(err.type === 'entity.too.large' ? 413 : 400).json({
          error:
            err.type === 'entity.too.large'
              ? 'El texto enviado es demasiado grande para traducir.'
              : 'No se pudo leer el texto enviado para traducir.',
        });
        return;
      }
      next(err);
    }
  );

  app.post('/api/translate', async (req, res) => {
    const rawText = req.body?.text;
    if (typeof rawText !== 'string') {
      res.status(400).json({ error: 'Envía un texto válido para traducir.' });
      return;
    }

    const text = rawText.trim();
    if (!text) {
      res.json({ translation: '' });
      return;
    }

    if (text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({
        error: `El texto es demasiado largo (máximo ${MAX_TEXT_LENGTH} caracteres por fila).`,
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Falta configurar la clave de traducción en el servidor. Agrégala en Settings > Secrets.',
      });
      return;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error('UPSTREAM_TIMEOUT'));
        }, 30000);
        if (typeof timer.unref === 'function') timer.unref();
      });

      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Eres un traductor experto de español a portugués brasileño natural y conversacional, incluyendo modismos y lenguaje coloquial. Devuelve únicamente la traducción directa al portugués, conservando el tono y la puntuación. No agregues comillas, etiquetas de Speaker, explicaciones ni notas.',
          input: text,
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
        }),
        timeoutPromise,
      ]);

      let translation = interaction.output_text?.trim() ?? '';
      if (!translation && Array.isArray(interaction.steps)) {
        const stepTexts: string[] = [];
        for (const step of interaction.steps) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            for (const block of step.content) {
              if (block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
                stepTexts.push(block.text.trim());
              }
            }
          }
        }
        translation = stepTexts.join(' ').trim();
      }
      if (!translation) {
        res.status(502).json({
          error: 'No se recibió una traducción válida. Intenta de nuevo.',
        });
        return;
      }

      res.json({ translation });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 502;
      console.error('Translate API error:', {
        status,
        reason: message === 'UPSTREAM_TIMEOUT' ? 'timeout' : err instanceof Error ? err.name : 'unknown',
      });
      if (message === 'UPSTREAM_TIMEOUT') {
        res.status(504).json({
          error: 'La traducción tardó demasiado. Intenta de nuevo.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Se alcanzó el límite de traducción por ahora. Espera un momento e intenta de nuevo.',
        });
        return;
      }
      if (status === 401 || status === 403 || message.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error:
            'No se pudo autorizar la traducción. Revisa tu clave en Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: 'No se pudo traducir en este momento. Intenta de nuevo.',
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
  });

  app.all(/^\/api\//, (_req, res) => {
    res.status(404).json({ error: 'Ruta de API no encontrada.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ANCLA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
