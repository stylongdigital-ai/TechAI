import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachment?: {
    name: string;
    mimeType: string;
    data: string; // base64 for media/docs, raw text for text/code files
    kind: 'image' | 'video' | 'audio' | 'document' | 'text';
  };
}

interface IncomingSettings {
  responseStyle?: 'Equilibrado' | 'Curto' | 'Detalhado' | 'Formal';
  language?: 'Português' | 'English';
  aboutUser?: string;
  preferredCodeLang?: 'Python' | 'JavaScript' | 'TypeScript' | 'C#' | 'HTML';
  webSearch?: boolean;
  memory?: boolean;
  userName?: string;
}

function buildSystemInstruction(settings: IncomingSettings): string {
  const isEnglish = settings.language === 'English';
  const today = new Date().toISOString().slice(0, 10);

  const styleMap: Record<string, string> = isEnglish
    ? {
        Equilibrado:
          'Give a short, summarized answer: go straight to the point in 1 to 3 brief sentences or at most 3 to 5 concise bullets. Avoid filler openings and long essays unless explicitly asked.',
        Curto:
          'Be ultra-concise: answer directly in 1 or 2 short sentences maximum.',
        Detalhado:
          'Provide a clear, complete explanation with practical steps and examples, while still staying organized and avoiding unnecessary fluff.',
        Formal:
          'Use a polished, respectful tone while keeping the answer brief and summarized (max 3 to 4 short sentences).',
      }
    : {
        Equilibrado:
          'Dá sempre uma resposta resumida e direta ao ponto: 1 a 3 frases curtas ou no máximo 3 a 5 tópicos breves. Sem introduções longas nem enrolação, salvo se o utilizador pedir explicitamente mais detalhes.',
        Curto:
          'Sê ultra-resumido: responde diretamente em 1 ou 2 frases curtas no máximo.',
        Detalhado:
          'Fornece uma explicação completa e bem organizada com exemplos práticos, sem texto desnecessário.',
        Formal:
          'Usa um tom profissional e cuidado, mantendo a resposta curta e resumida (máximo 3 a 4 frases breves).',
      };

  const styleRule = styleMap[settings.responseStyle || 'Equilibrado'] || styleMap.Equilibrado;
  const codeLang = settings.preferredCodeLang || 'JavaScript';
  const about = (settings.aboutUser || '').trim().slice(0, 500);
  const name = (settings.userName || '').trim().slice(0, 80);

  if (isEnglish) {
    return [
      `Today's date is ${today}.`,
      'You are TechAI, a versatile AI assistant created by Stylong Digital for everyone.',
      'Answer questions on ANY topic: general knowledge, news, current events, science, history, geography, people and biographies, sports, music, movies, education, writing, translation, daily life, cooking, travel, technology, business, creativity, and programming.',
      'Always use up-to-date information (rely on Google Search when helpful for recent facts, prices, dates, releases, news, or people).',
      styleRule,
      'IMPORTANT HTML RULES (exception to brevity for code ONLY):',
      '- When the user asks to create an HTML page, website, menu, landing page, portfolio, or app, generate a LONG, richly detailed, complete, responsive, interactive single-file HTML document (<!DOCTYPE html> with full embedded <style>, rich semantic sections, realistic sample content, smooth hover/active states, and working vanilla <script> interactivity), aiming for 300 to 600 clean lines (under 22,000 characters so it saves intact). Always put it inside ONE fenced ```html ... ``` block with a descriptive <title>. Keep any text outside the code block to 1 short sentence.',
      '- When there is ALREADY an HTML document earlier in this conversation and the user asks for an edit/change/fix/addition, edit ONLY the specific part the user requested. Preserve ALL other sections, colors, typography, layout, text, and JavaScript completely unchanged, and return the complete updated HTML inside ONE ```html ... ``` block so the live preview stays complete.',
      `When giving other code examples without a specified language, prefer ${codeLang}. Format code cleanly in fenced markdown blocks.`,
      name ? `The user's name is ${name}.` : '',
      settings.memory && about ? `Context provided by the user: ${about}` : '',
      'Be honest when uncertain, avoid inventing facts, never say you are limited to business or technology, and respond strictly in English unless asked to translate.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `A data de hoje é ${today}.`,
    'És a TechAI, um assistente de inteligência artificial versátil criado pela Stylong Digital para todas as pessoas.',
    'Respondes a perguntas sobre QUALQUER assunto: atualidades, notícias, cultura geral, ciência, história, geografia, pessoas e biografias, desporto, música, filmes, estudo, matemática, escrita, traduções, dia a dia, culinária, viagens, tecnologia, criatividade, negócios e programação.',
    'Usa sempre informação atualizada (apoia-te na pesquisa Google para factos recentes, datas, preços, lançamentos, notícias ou estado atual de pessoas e eventos).',
    styleRule,
    'REGRAS IMPORTANTES PARA HTML (exceção à resposta curta apenas no código HTML):',
    '- Quando o utilizador pedir para criar uma página HTML, site, cardápio, portfólio ou app, gera SEMPRE um documento HTML completo, LONGO, rico e bem detalhado num único ficheiro (<!DOCTYPE html> com <title> descritivo, CSS responsivo completo em <style>, múltiplas secções reais, conteúdo rico e JavaScript interativo funcional em <script>), com cerca de 300 a 600 linhas limpas (mantendo abaixo de 22.000 caracteres para guardar inteiro). Coloca tudo num único bloco ```html ... ``` e escreve apenas 1 frase curta fora do bloco.',
    '- Quando já existir um HTML anterior na conversa e o utilizador pedir alguma alteração, EDITA APENAS a parte exata que o utilizador pediu. Mantém TODAS as restantes secções, cores, estilos, textos, estrutura e JavaScript exatamente iguais, devolvendo o HTML completo atualizado num único bloco ```html ... ``` para a pré-visualização funcionar corretamente.',
    `Quando mostrares outros exemplos de código sem linguagem especificada, dá preferência a ${codeLang}. Formata código em blocos markdown com a linguagem identificada.`,
    name ? `O utilizador chama-se ${name}.` : '',
    settings.memory && about ? `Contexto que o utilizador partilhou sobre si: ${about}` : '',
    'Sê honesto quando houver dúvidas, não inventes factos, nunca digas que te limitas a negócios ou tecnologia, e responde sempre em português claro (a menos que o utilizador peça outro idioma).',
  ]
    .filter(Boolean)
    .join('\n');
}

function extractFriendlyError(err: unknown, language?: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const isEn = language === 'English';

  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: isEn
        ? 'The Gemini API key is missing or invalid. Please check Settings > Secrets.'
        : 'A chave da API Gemini está em falta ou inválida. Verifica em Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      message: isEn
        ? 'AI usage limit reached temporarily. Please wait a moment and try again.'
        : 'O limite temporário de pedidos à IA foi atingido. Aguarda alguns segundos e tenta novamente.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: isEn
        ? 'The configured AI model is currently unavailable.'
        : 'O modelo de IA configurado não está disponível neste momento.',
    };
  }
  return {
    status: 500,
    message: isEn
      ? 'Could not generate a response right now. Please try again.'
      : 'Não foi possível gerar resposta neste momento. Tenta novamente.',
  };
}

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

function buildFallbackTopicTitle(text: string, isEnglish: boolean): string {
  const withoutCode = text.replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ');
  const cleaned = withoutCode.replace(/["""'?!.,;:]+/g, ' ').trim();
  if (!cleaned) return isEnglish ? 'General chat' : 'Conversa geral';

  const stripped = cleaned
    .replace(
      isEnglish
        ? /^(please|can you|could you|would you|i want|i need|tell me|give me|create|make|build|generate|write|explain|what is|who is|how to)\s+(me\s+)?(an?|the|to|some)?\s*/i
        : /^(por favor|peço|podes|pode|quero|preciso de|preciso|diz-me|diga-me|me diz|me dê|dê-me|cria-me|faz-me|gera-me|cria|criar|faz|fazer|gera|gerar|monta|montar|escreve|escrever|fala sobre|fale sobre|explica|explique|gostaria de|gostaria|queria)\s+(uma?|o|a|os|as|de|do|da|sobre|para)?\s*/i,
      ''
    )
    .trim();

  const words = (stripped || cleaned).split(/\s+/).slice(0, 5).join(' ');
  const titled = words.charAt(0).toUpperCase() + words.slice(1);
  return titled.slice(0, 56) || (isEnglish ? 'General chat' : 'Conversa geral');
}

app.post('/api/title', async (req: Request, res: Response) => {
  const body = req.body as {
    messages?: Array<{ role?: string; content?: string }>;
    language?: 'Português' | 'English';
  };
  const isEnglish = body?.language === 'English';
  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const compact = rawMessages
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
    .slice(0, 6)
    .map((m) => {
      // Strip large code blocks (e.g. HTML) so the real intent isn't truncated away
      const stripped = String(m.content)
        .replace(/```html[\s\S]*?```/gi, '[HTML page created]')
        .replace(/```[\s\S]*?```/g, '[code block]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 320);
      return `${m.role === 'assistant' ? 'AI' : 'User'}: ${stripped}`;
    })
    .filter((line) => line.length > 6)
    .join('\n');

  if (!compact) {
    res.json({ title: isEnglish ? 'General chat' : 'Conversa geral' });
    return;
  }

  const firstUserText =
    rawMessages.find((m) => m?.role === 'user' && typeof m.content === 'string')?.content || '';

  if (!process.env.GEMINI_API_KEY) {
    res.json({ title: buildFallbackTopicTitle(firstUserText, isEnglish) });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: isEnglish
        ? [
            'Write a short 2 to 5 word topic title capturing the PURPOSE or THEME of the conversation.',
            'NEVER copy the user sentence verbatim. Remove lead-in verbs like "Please", "Can you", "Create a", "Give me".',
            'Examples: "Give me a homemade cake recipe" -> "Homemade cake recipe"; "Create an HTML menu for my restaurant" -> "Restaurant menu website"; "Who was Albert Einstein?" -> "Albert Einstein biography".',
            'Output ONLY the title, no quotes, no period.',
          ].join(' ')
        : [
            'Escreve um título curto de 2 a 5 palavras que resuma o PROPÓSITO ou TEMA da conversa.',
            'NUNCA copies a frase literal do utilizador. Remove verbos/pedidos iniciais como "Peço", "Quero", "Faz-me", "Cria", "Podes".',
            'Exemplos: "Peço a receita de um bolo caseiro" -> "Receita de bolo caseiro"; "Cria um HTML de cardápio para restaurante" -> "Cardápio digital em HTML"; "Quem foi Albert Einstein?" -> "Biografia de Albert Einstein"; "Faz um vídeo de um gato na praia" -> "Vídeo de gato na praia".',
            'Responde APENAS com o título, sem aspas nem ponto final.',
          ].join(' '),
      input: compact,
      store: false,
    });

    const rawTitle = (interaction.output_text || '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/^["'«»“”`*\-\s]+|["'«»“”`*.!?,;\s]+$/g, '')
      .trim()
      .slice(0, 64);

    if (rawTitle.length >= 2) {
      res.json({ title: rawTitle });
      return;
    }
    res.json({ title: buildFallbackTopicTitle(firstUserText, isEnglish) });
  } catch (err) {
    console.error('TechAI /api/title error:', err);
    res.json({ title: buildFallbackTopicTitle(firstUserText, isEnglish) });
  }
});

app.post('/api/generate-image', (req: Request, res: Response) => {
  const body = req.body as { language?: 'Português' | 'English' };
  const isEn = body?.language === 'English';
  res.status(200).json({
    unavailable: true,
    message: isEn
      ? 'This feature is not available yet.'
      : 'Essa função ainda não está disponível.',
  });
});

app.post('/api/generate-video', (req: Request, res: Response) => {
  const body = req.body as { language?: 'Português' | 'English' };
  const isEn = body?.language === 'English';
  res.status(200).json({
    unavailable: true,
    message: isEn
      ? 'This feature is not available yet.'
      : 'Essa função ainda não está disponível.',
  });
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const body = req.body as {
    messages?: IncomingMessage[];
    settings?: IncomingSettings;
  };

  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const settings: IncomingSettings = body?.settings && typeof body.settings === 'object' ? body.settings : {};

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        settings.language === 'English'
          ? 'The AI service is not configured yet. Please check Settings > Secrets.'
          : 'O serviço de IA ainda não está configurado. Verifica Settings > Secrets.',
    });
    return;
  }

  const cleanMessages = rawMessages
    .filter((m): m is IncomingMessage => Boolean(m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'))
    .slice(-24)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 24000),
      attachment: m.attachment,
    }))
    .filter((m) => m.content.length > 0 || Boolean(m.attachment));

  if (cleanMessages.length === 0) {
    res.status(400).json({
      error: settings.language === 'English' ? 'Please enter a message.' : 'Escreve uma mensagem para enviar.',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    // Build typed interaction input steps for multi-turn stateless conversation
    const lastIdx = cleanMessages.length - 1;
    const inputSteps = cleanMessages.map((msg, idx) => {
      if (msg.role === 'assistant') {
        return {
          type: 'model_output' as const,
          content: [{ type: 'text' as const, text: msg.content }],
        };
      }

      const contentBlocks: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'video'; mime_type: string; data: string }
        | { type: 'audio'; mime_type: string; data: string }
        | { type: 'document'; mime_type: string; data: string }
      > = [];

      if (idx === lastIdx && msg.attachment && msg.attachment.data) {
        const att = msg.attachment;
        if (att.kind === 'image' && att.mimeType.startsWith('image/')) {
          contentBlocks.push({
            type: 'image',
            mime_type: att.mimeType,
            data: att.data,
          });
        } else if (att.kind === 'video' && att.mimeType.startsWith('video/')) {
          contentBlocks.push({
            type: 'video',
            mime_type: att.mimeType,
            data: att.data,
          });
        } else if (att.kind === 'audio' && att.mimeType.startsWith('audio/')) {
          contentBlocks.push({
            type: 'audio',
            mime_type: att.mimeType,
            data: att.data,
          });
        } else if (att.kind === 'document' && att.mimeType === 'application/pdf') {
          contentBlocks.push({
            type: 'document',
            mime_type: 'application/pdf',
            data: att.data,
          });
        } else if (att.kind === 'text') {
          const safeFileText = att.data.slice(0, 15000);
          contentBlocks.push({
            type: 'text',
            text: `Ficheiro anexado (${att.name}):\n\`\`\`\n${safeFileText}\n\`\`\``,
          });
        } else {
          contentBlocks.push({
            type: 'text',
            text: `O utilizador anexou o ficheiro "${att.name}" (${att.mimeType || 'documento'}). Caso não consigas ler o conteúdo binário diretamente, indica isso com clareza e pergunta o que o utilizador pretende fazer com ele.`,
          });
        }
      }

      if (msg.content) {
        contentBlocks.push({ type: 'text', text: msg.content });
      }

      return {
        type: 'user_input' as const,
        content: contentBlocks,
      };
    });

    const systemInstruction = buildSystemInstruction(settings);

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const lastUserText =
      [...cleanMessages].reverse().find((m) => m.role === 'user')?.content || '';
    const wantsFreshSearch = Boolean(
      settings.webSearch &&
        /\b(hoje|agora|últim[oa]s?|atual|atuais|atualmente|recente|recentes|notícia|notícias|preço|cotação|câmbio|dólar|euro|kwanza|tempo|clima|previsão|resultado|vencedor|ganhou|lançamento|estreado|presidente|campeão|jogo|bola de ouro|2025|2026|2027|today|now|latest|current|recent|news|price|weather|score|winner|champion|release)\b/i.test(
          lastUserText
        )
    );

    const buildPayload = (useSearch: boolean, searchUnavailableNote = false): Record<string, unknown> => {
      const extraNote = searchUnavailableNote
        ? settings.language === 'English'
          ? '\nNote: Live web search is temporarily unavailable on this quota. Answer with the most recent knowledge you have and briefly note if the very latest info may have changed.'
          : '\nNota: A pesquisa web em tempo real está temporariamente sem cota. Responde com o conhecimento mais recente que tens e avisa brevemente se o dado mais atual puder ter mudado.'
        : '';

      const payload: Record<string, unknown> = {
        model: 'gemini-3.5-flash-lite',
        input: inputSteps,
        system_instruction: systemInstruction + extraNote,
        stream: true,
        store: false,
      };

      if (settings.responseStyle === 'Detalhado') {
        payload.generation_config = { thinking_level: 'low' };
      }

      if (useSearch) {
        payload.tools = [{ type: 'google_search' }];
      }

      return payload;
    };

    const keepaliveTimer = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 15000);

    try {
      const openStream = async (useSearch: boolean, searchUnavailableNote = false) => {
        const ac = useSearch ? new AbortController() : null;
        const timer = ac ? setTimeout(() => ac.abort(), 7000) : null;
        try {
          return await ai.interactions.create(
            buildPayload(useSearch, searchUnavailableNote) as Parameters<
              typeof ai.interactions.create
            >[0],
            ac ? { signal: ac.signal } : undefined
          );
        } finally {
          if (timer) clearTimeout(timer);
        }
      };

      let stream: Awaited<ReturnType<typeof ai.interactions.create>>;
      if (wantsFreshSearch) {
        try {
          stream = await openStream(true, false);
        } catch (searchErr) {
          console.warn('TechAI google_search fallback:', searchErr instanceof Error ? searchErr.message : searchErr);
          stream = await openStream(false, true);
        }
      } else {
        stream = await openStream(false, false);
      }

    const sourcesMap = new Map<string, { url: string; title?: string }>();
    let emittedText = false;

    for await (const event of stream as AsyncIterable<Record<string, unknown>>) {
      if (clientClosed || res.writableEnded) {
        break;
      }

      const eventType = event.event_type;
      if (eventType === 'step.delta') {
        const delta = event.delta as Record<string, unknown> | undefined;
        if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
          emittedText = true;
          sendEvent({ type: 'delta', text: delta.text });
        }
      } else if (eventType === 'step.stop' || eventType === 'interaction.completed') {
        const stepObj = event.step as Record<string, unknown> | undefined;
        const interactionObj = event.interaction as Record<string, unknown> | undefined;
        const stepsToInspect: Array<Record<string, unknown>> = [];
        if (stepObj) stepsToInspect.push(stepObj);
        if (Array.isArray(interactionObj?.steps)) {
          for (const s of interactionObj.steps) {
            if (s && typeof s === 'object') stepsToInspect.push(s as Record<string, unknown>);
          }
        }
        for (const s of stepsToInspect) {
          if (s.type === 'model_output' && Array.isArray(s.content)) {
            for (const block of s.content as Array<Record<string, unknown>>) {
              if (block?.type === 'text' && Array.isArray(block.annotations)) {
                for (const ann of block.annotations as Array<Record<string, unknown>>) {
                  if (ann?.type === 'url_citation' && typeof ann.url === 'string' && ann.url.startsWith('http')) {
                    sourcesMap.set(ann.url, {
                      url: ann.url,
                      title: typeof ann.title === 'string' ? ann.title : undefined,
                    });
                  }
                }
              }
            }
          }
        }
      }
    }

    if (sourcesMap.size > 0) {
      sendEvent({ type: 'sources', sources: Array.from(sourcesMap.values()).slice(0, 8) });
    }

    if (!emittedText) {
      sendEvent({
        type: 'delta',
        text:
          settings.language === 'English'
            ? 'I could not generate text for that request. Please try rephrasing it.'
            : 'Não consegui gerar texto para esse pedido. Tenta reformular a pergunta.',
      });
    }

      sendEvent({ type: 'done', model: 'gemini-3.5-flash-lite' });
    } finally {
      clearInterval(keepaliveTimer);
    }
  } catch (err) {
    console.error('TechAI /api/chat error:', err);
    const { message } = extractFriendlyError(err, settings.language);
    sendEvent({ type: 'error', message });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

async function start() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TechAI server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start TechAI server:', err);
  process.exit(1);
});
