import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '20mb' }));

function getGeminiClient(apiVersion?: 'v1beta'): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientUnavailable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand');
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  try {
    return await ai.models.generateContent(params);
  } catch (err) {
    if (isTransientUnavailable(err) && params.model === 'gemini-4-hydrogen') {
      await new Promise((r) => setTimeout(r, 450));
      return await ai.models.generateContent({
        ...params,
        model: 'gemini-3.1-flash-lite',
      });
    }
    throw err;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
  });
});

app.post('/api/structure', async (req, res) => {
  try {
    const { mode, role, normalizedTranscript, rawTranscript, authorName } = req.body ?? {};

    if (mode !== 'clinic' && mode !== 'field') {
      res.status(400).json({ error: 'Invalid workspace mode. Expected "clinic" or "field".' });
      return;
    }

    if (typeof normalizedTranscript !== 'string' || normalizedTranscript.trim().length === 0) {
      res.status(400).json({ error: 'Transcript text is required.' });
      return;
    }

    if (normalizedTranscript.length > 5000) {
      res.status(400).json({ error: 'Transcript exceeds maximum allowed length (5000 characters).' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Switch to Local Parser or configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const safeRole = typeof role === 'string' && role.trim() ? role.trim().slice(0, 60) : mode === 'clinic' ? 'Doctor' : 'Shift Supervisor';
    const safeAuthor = typeof authorName === 'string' && authorName.trim() ? authorName.trim().slice(0, 80) : safeRole;
    const safeRaw = typeof rawTranscript === 'string' ? rawTranscript.slice(0, 4000) : normalizedTranscript;

    if (mode === 'clinic') {
      const response = await generateWithFallback(ai, {
        model: 'gemini-4-hydrogen',
        contents: `Role: ${safeRole}\nAuthor: ${safeAuthor}\nRaw Spoken Transcript: ${safeRaw}\nDictionary-Normalized Transcript: ${normalizedTranscript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a clinical documentation normalizer for Indian private outpatient clinics. Extract accurate, concise structured fields from Hinglish/regional code-switched voice dictations without inventing clinical facts not stated in the transcript. Leave any unmentioned field as "None noted" or an empty string. Keep the Patient WhatsApp Summary polite, clear, and directly actionable for Indian patients.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              chiefComplaint: {
                type: Type.STRING,
                description: 'Primary reason for consultation and duration.',
              },
              symptoms: {
                type: Type.STRING,
                description: 'Associated symptoms, vitals, and physical observations.',
              },
              prescriptions: {
                type: Type.STRING,
                description: 'Medications with dosage, frequency, and duration.',
              },
              labOrders: {
                type: Type.STRING,
                description: 'Diagnostic or pathology tests ordered.',
              },
              followUpAdvice: {
                type: Type.STRING,
                description: 'Diet, hydration, warning signs, and follow-up timing.',
              },
              summaryText: {
                type: Type.STRING,
                description: 'Clean, patient-ready WhatsApp consultation summary.',
              },
            },
            required: [
              'chiefComplaint',
              'symptoms',
              'prescriptions',
              'labOrders',
              'followUpAdvice',
              'summaryText',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        fields: {
          chiefComplaint: String(parsed.chiefComplaint ?? '').slice(0, 600),
          symptoms: String(parsed.symptoms ?? '').slice(0, 800),
          prescriptions: String(parsed.prescriptions ?? '').slice(0, 1000),
          labOrders: String(parsed.labOrders ?? '').slice(0, 600),
          followUpAdvice: String(parsed.followUpAdvice ?? '').slice(0, 1200),
        },
        summaryText: String(parsed.summaryText ?? '').slice(0, 3000),
      });
      return;
    }

    const response = await generateWithFallback(ai, {
      model: 'gemini-4-hydrogen',
      contents: `Role: ${safeRole}\nAuthor: ${safeAuthor}\nRaw Spoken Transcript: ${safeRaw}\nDictionary-Normalized Transcript: ${normalizedTranscript}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are an operations documentation normalizer for Indian warehouse, logistics, and industrial field teams. Extract accurate, concise structured log fields from Hinglish/regional code-switched voice dictations without inventing SKU numbers or incidents not stated. Format a crisp Shift Handover Note suitable for WMS/ERP logs or operations WhatsApp/Slack groups.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            zoneFacility: {
              type: Type.STRING,
              description: 'Warehouse zone, loading bay, cold storage area, or hub.',
            },
            damagedSkus: {
              type: Type.STRING,
              description: 'Damaged SKUs, carton condition, and affected unit counts.',
            },
            stockDiscrepancies: {
              type: Type.STRING,
              description: 'Shortages, overages, or manifest variances.',
            },
            safetyHazards: {
              type: Type.STRING,
              description: 'Spills, leaks, obstructions, or safety escalations.',
            },
            equipmentChecks: {
              type: Type.STRING,
              description: 'Forklifts, temperature monitors, dock locks, or inspection checks.',
            },
            dispatchDelays: {
              type: Type.STRING,
              description: 'Inbound/outbound vehicle delays, hub hold-ups, and ETAs.',
            },
            summaryText: {
              type: Type.STRING,
              description: 'Concise, actionable Shift Handover Note for WMS/ERP and ops chat.',
            },
          },
          required: [
            'zoneFacility',
            'damagedSkus',
            'stockDiscrepancies',
            'safetyHazards',
            'equipmentChecks',
            'dispatchDelays',
            'summaryText',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({
      fields: {
        zoneFacility: String(parsed.zoneFacility ?? '').slice(0, 400),
        damagedSkus: String(parsed.damagedSkus ?? '').slice(0, 800),
        stockDiscrepancies: String(parsed.stockDiscrepancies ?? '').slice(0, 800),
        safetyHazards: String(parsed.safetyHazards ?? '').slice(0, 800),
        equipmentChecks: String(parsed.equipmentChecks ?? '').slice(0, 800),
        dispatchDelays: String(parsed.dispatchDelays ?? '').slice(0, 800),
      },
      summaryText: String(parsed.summaryText ?? '').slice(0, 3000),
    });
  } catch (error) {
    console.error('Gemini /api/structure error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to structure transcript with Gemini AI.';
    res.status(502).json({ error: message });
  }
});

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script, warm natural everyday Indian phrasing)',
  kn: 'Kannada (Kannada script, clear polite Indian phrasing)',
  ta: 'Tamil (Tamil script, clear polite Indian phrasing)',
  te: 'Telugu (Telugu script, clear polite Indian phrasing)',
  mr: 'Marathi (Devanagari script, clear polite Indian phrasing)',
};

app.post('/api/translate-summary', async (req, res) => {
  try {
    const { summaryText, targetLanguage, mode } = req.body ?? {};

    if (typeof summaryText !== 'string' || !summaryText.trim()) {
      res.status(400).json({ error: 'summaryText is required.' });
      return;
    }

    if (summaryText.length > 3500) {
      res.status(400).json({ error: 'Summary text is too long to translate.' });
      return;
    }

    const langLabel = LANGUAGE_NAMES[String(targetLanguage)];
    if (!langLabel) {
      res.status(400).json({ error: 'Unsupported target language.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const domainContext =
      mode === 'field'
        ? 'Indian warehouse, logistics, and shift operations handover log for supervisors and truck drivers'
        : 'Indian outpatient clinic consultation summary sent to a patient on WhatsApp';

    const response = await generateWithFallback(ai, {
      model: 'gemini-4-hydrogen',
      contents: `Translate the following ${domainContext} into ${langLabel}. Keep exact medication names (like Paracetamol 650mg / Dolo 650), lab test names (like Dengue NS1, CBC), SKU codes (like SKU-WH-902), and bay numbers accurate and clearly readable while making all instructions natural and polite. Preserve WhatsApp *bold* formatting and line breaks. Return ONLY the translated text.\n\n${summaryText}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const translatedText = (response.text ?? '').trim();
    if (!translatedText) {
      res.status(502).json({ error: 'Empty translation response from Gemini.' });
      return;
    }

    res.json({ translatedText });
  } catch (error) {
    console.error('Gemini /api/translate-summary error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to translate summary with Gemini AI.';
    res.status(502).json({ error: message });
  }
});

const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/mp3': 'audio/mp3',
  'audio/mpeg': 'audio/mp3',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/webm': 'audio/webm',
  'audio/ogg': 'audio/ogg',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/aac': 'audio/aac',
  'audio/flac': 'audio/flac',
};

app.post('/api/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType, mode } = req.body ?? {};

    if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    if (audioBase64.length > 15 * 1024 * 1024) {
      res.status(400).json({ error: 'Audio file exceeds the 10 MB upload limit.' });
      return;
    }

    const normalizedMime = ALLOWED_AUDIO_MIMES[String(mimeType || '').toLowerCase()];
    if (!normalizedMime) {
      res.status(400).json({
        error: 'Unsupported audio format. Please upload MP3, WAV, M4A, OGG, or WebM audio.',
      });
      return;
    }

    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to transcribe uploaded voice notes.',
      });
      return;
    }

    const contextHint =
      mode === 'field'
        ? 'Transcribe this Indian warehouse, logistics, and industrial field voice note verbatim. Keep English logistics terms, SKU numbers, bay names, and Romanized Hinglish phrases (e.g. bay char, maal kam hai, gadi late hai) intact without inventing details.'
        : 'Transcribe this Indian outpatient clinic voice note verbatim. Keep English medical terms, medication brand names, dosages, lab orders, and Romanized Hinglish symptom phrases (e.g. tez bukhar, pet dard, para 650) intact without inventing details.';

    const audioPart = {
      inlineData: {
        mimeType: normalizedMime,
        data: audioBase64,
      },
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: { parts: [audioPart, { text: contextHint }] },
      });
    } catch (err) {
      if (isTransientUnavailable(err)) {
        await new Promise((r) => setTimeout(r, 450));
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: { parts: [audioPart, { text: contextHint }] },
        });
      } else {
        throw err;
      }
    }

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      res.status(422).json({
        error: 'No speech could be transcribed from this audio file. Please check the recording.',
      });
      return;
    }

    res.json({ transcript });
  } catch (error) {
    console.error('Gemini /api/transcribe error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to transcribe uploaded voice note.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const { text, language, mode } = req.body ?? {};

    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for audio generation.' });
      return;
    }

    const cleanedText = text.replace(/[*_`#[\]]/g, '').trim().slice(0, 2200);
    if (!cleanedText) {
      res.status(400).json({ error: 'Text is empty after formatting cleanup.' });
      return;
    }

    const ai = getGeminiClient('v1beta');
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const langCode = String(language || 'en');
    const langStyleMap: Record<string, string> = {
      en: 'Clear, calm Indian English speaker reading instructions carefully',
      hi: 'Warm, clear natural Indian Hindi speaker reading care instructions',
      kn: 'Warm, clear natural Kannada speaker reading instructions carefully',
      ta: 'Warm, clear natural Tamil speaker reading instructions carefully',
      te: 'Warm, clear natural Telugu speaker reading instructions carefully',
      mr: 'Warm, clear natural Marathi speaker reading instructions carefully',
    };
    const style = langStyleMap[langCode] || langStyleMap.en;
    const voiceName = mode === 'field' ? 'Charon' : 'Kore';

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanedText,
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const audioBase64 =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!audioBase64) {
      res.status(502).json({ error: 'Gemini TTS returned no audio data.' });
      return;
    }

    res.json({ audioBase64, mimeType: 'audio/wav' });
  } catch (error) {
    console.error('Gemini /api/tts error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to generate regional audio readback.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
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
    console.log(`VoiceVault Bharat server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
