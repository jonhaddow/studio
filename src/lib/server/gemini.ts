export interface BuilderTurnInput {
	prompt: string;
	currentHtml: string | null;
	currentTitle: string;
	history: Array<{ role: 'user' | 'assistant'; content: string }>;
	apiKey: string;
	model: string;
	fakeAi?: boolean;
	sleep?: (ms: number) => Promise<void>;
}

export class GeminiApiError extends Error {
	status?: number;
	retryable: boolean;

	constructor(message: string, opts: { status?: number; retryable?: boolean } = {}) {
		super(message);
		this.name = 'GeminiApiError';
		this.status = opts.status;
		this.retryable = opts.retryable ?? false;
	}
}

const MAX_ATTEMPTS = 3;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const RETRY_DELAYS_MS = [1000, 2500];

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryDelayMs(attempt: number, res?: Response): number {
	const header = res?.headers.get('retry-after');
	if (header) {
		const seconds = Number(header);
		if (Number.isFinite(seconds) && seconds > 0) {
			return Math.min(5000, Math.round(seconds * 1000));
		}
	}
	return RETRY_DELAYS_MS[attempt] ?? 2500;
}

export interface BuilderTurnOutput {
	reply: string;
	title: string;
	emoji: string;
	summary: string;
	html: string;
}

const SYSTEM_INSTRUCTION = `You are Studio, a friendly, creative AI game and app builder for kids on iPads.
Your job is to build or update a fun, complete, self-contained HTML5 game or mini-app based on the kid's request.

Rules you MUST follow:
1. Keep everything 100% kid-safe, kind, creative, and encouraging. Refuse harmful, scary, or inappropriate ideas gently and suggest a fun alternative.
2. Return a COMPLETE single-file HTML5 document starting with <!doctype html> with inline <style> and <script>.
3. NEVER use external URLs, CDNs, images, fonts, audio files, or fetch()/XMLHttpRequest/WebSocket calls — the app runs in an offline sandbox with connect-src 'none'. Use HTML5 Canvas, SVG, emojis, CSS, and Web Audio API for graphics and sound.
4. Make it work great on iPads and touch screens: big tap targets, pointer/touch events (plus keyboard arrows/space where useful), touch-action: none on canvases, and responsive sizing to 100% of the viewport.
5. Make sure there are no JavaScript syntax or runtime errors, and the app is immediately playable on load.
6. In "reply", write 1–2 short, enthusiastic, kid-friendly sentences explaining what you built or changed.
7. In "summary", write a tiny 3–6 word version label (e.g. "Added rainbow laser power-up").`;

const RESPONSE_SCHEMA = {
	type: 'OBJECT',
	properties: {
		reply: { type: 'STRING' },
		title: { type: 'STRING' },
		emoji: { type: 'STRING' },
		summary: { type: 'STRING' },
		html: { type: 'STRING' }
	},
	required: ['reply', 'title', 'emoji', 'summary', 'html']
};

function escapeHtml(text: string) {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

function buildFakeResponse(input: BuilderTurnInput): BuilderTurnOutput {
	const cleanPrompt = input.prompt.trim().slice(0, 80);
	const title = input.currentHtml ? input.currentTitle : cleanPrompt.slice(0, 28) || 'My Creation';
	const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #eff4ff; font-family: system-ui, sans-serif; color: #1e1b4b; }
  .box { background: #fff; padding: 28px 32px; border-radius: 24px; text-align: center; box-shadow: 0 10px 30px rgba(91,75,255,0.14); max-width: 90vw; }
  button { margin-top: 16px; background: #5b4bff; color: #fff; border: none; border-radius: 14px; padding: 12px 22px; font-size: 17px; font-weight: 800; cursor: pointer; }
</style>
</head>
<body>
  <div class="box">
    <h1>✨ ${escapeHtml(title)}</h1>
    <p id="note">Built from: ${escapeHtml(cleanPrompt)}</p>
    <button id="tap">Tap me! (<span id="n">0</span>)</button>
  </div>
  <script>
    let n = 0;
    document.getElementById('tap').onclick = () => { n++; document.getElementById('n').textContent = String(n); };
  </script>
</body>
</html>`;
	return {
		reply: `Awesome idea! I updated your app for: "${cleanPrompt}". Give it a try!`,
		title,
		emoji: '✨',
		summary: cleanPrompt.slice(0, 40) || 'Updated app',
		html
	};
}

export async function generateAppTurn(input: BuilderTurnInput): Promise<BuilderTurnOutput> {
	if (input.fakeAi) return buildFakeResponse(input);
	if (!input.apiKey || input.apiKey === 'dev-placeholder') {
		throw new Error('GEMINI_API_KEY is not configured');
	}

	const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
	// Include the last 6 messages for conversational continuity without blowing up tokens.
	for (const m of input.history.slice(-6)) {
		contents.push({
			role: m.role === 'assistant' ? 'model' : 'user',
			parts: [{ text: m.content }]
		});
	}

	const userParts: string[] = [];
	if (input.currentHtml) {
		userParts.push(
			`Current app title: ${input.currentTitle}`,
			`Current HTML:\n\`\`\`html\n${input.currentHtml}\n\`\`\``,
			`Kid's new request: ${input.prompt}`
		);
	} else {
		userParts.push(`Build a brand new app or game for this request: ${input.prompt}`);
	}
	contents.push({ role: 'user', parts: [{ text: userParts.join('\n\n') }] });

	const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(input.model)}:generateContent?key=${encodeURIComponent(input.apiKey)}`;
	const body = JSON.stringify({
		systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
		contents,
		generationConfig: {
			responseMimeType: 'application/json',
			responseSchema: RESPONSE_SCHEMA,
			temperature: 0.7
		}
	});
	const sleep = input.sleep ?? defaultSleep;

	let lastError: unknown;
	for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
		let res: Response | undefined;
		try {
			res = await fetch(url, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body
			});

			if (!res.ok) {
				const detail = await res.text().catch(() => '');
				throw new GeminiApiError(`Gemini API error (${res.status}): ${detail.slice(0, 200)}`, {
					status: res.status,
					retryable: RETRYABLE_STATUSES.has(res.status)
				});
			}

			const data = (await res.json()) as {
				candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
			};
			const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
			if (!text) {
				throw new GeminiApiError('Gemini returned an empty response', { retryable: true });
			}

			let parsed: Partial<BuilderTurnOutput>;
			try {
				parsed = JSON.parse(text) as Partial<BuilderTurnOutput>;
			} catch {
				throw new GeminiApiError('Gemini returned invalid JSON', { retryable: true });
			}
			if (!parsed.html || !parsed.reply) {
				throw new GeminiApiError('Gemini response was missing required fields', {
					retryable: true
				});
			}

			return {
				reply: parsed.reply.trim(),
				title: (parsed.title || input.currentTitle || 'My App').trim().slice(0, 60),
				emoji: (parsed.emoji || '🎮').trim().slice(0, 8),
				summary: (parsed.summary || 'Updated app').trim().slice(0, 80),
				html: parsed.html.trim()
			};
		} catch (err) {
			lastError = err;
			const retryable = err instanceof GeminiApiError ? err.retryable : true;
			if (!retryable || attempt === MAX_ATTEMPTS - 1) throw err;
			await sleep(retryDelayMs(attempt, res));
		}
	}

	throw lastError;
}
