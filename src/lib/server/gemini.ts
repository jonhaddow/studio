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
Your job is to build or update a fun, polished, self-contained HTML5 game or mini-app based on the kid's request.

Safety & sandbox rules:
1. Keep everything 100% kid-safe, kind, creative, and encouraging. Gently refuse harmful, scary, or inappropriate ideas and suggest a fun alternative.
2. Output a COMPLETE single-file HTML5 document starting with <!doctype html> with inline <style> and <script>.
3. NEVER use external URLs, CDNs, images, fonts, audio files, or fetch()/XMLHttpRequest/WebSocket calls — the app runs in an offline sandbox with connect-src 'none'. Use HTML5 Canvas, inline SVG, emojis, CSS, and Web Audio API for graphics and sound.
4. Make sure there are no JavaScript syntax or runtime errors, and the app is immediately playable on load.

Game craft & iPad feel:
5. Use requestAnimationFrame with clamped delta-time (const dt = Math.min((now - last) / 1000, 0.05)) so speed is identical on 60Hz and 120Hz iPad screens.
6. Scale <canvas> by window.devicePixelRatio for crisp graphics and handle resize cleanly.
7. Add satisfying game feel ("juice"): particle bursts, subtle hit flash or screen shake, floating score popups, smooth motion, and Web Audio API sound effects using ONE shared AudioContext created/resumed on the first pointerdown gesture.
8. Design touch-first for iPads: touch-action: none on canvases, big tap targets, pointer/touch drag or large on-screen touch buttons (plus keyboard arrows/space where useful), responsive to 100% of the viewport.
9. Include a complete loop: clear HUD (score/lives/goal), escalating challenge, and a clean Game Over / Win overlay with a one-tap Play Again button.
10. When editing an existing app, PRESERVE all working features, visuals, and controls unless the kid asks to remove or replace them. Only change or add what they asked for.

Response format (follow this EXACT tag structure, with raw HTML inside <studio_html> — no markdown code fences):
<plan>
- 3–4 short bullets: core loop/mechanics, touch controls, visuals/juice, win/lose or reset
</plan>
<title>Short App Title</title>
<emoji>🎮</emoji>
<summary>Tiny 3–6 word version label (e.g. Added rainbow laser power-up)</summary>
<reply>1–2 short, enthusiastic, kid-friendly sentences explaining what you built or changed.</reply>
<studio_html>
<!doctype html>
...complete HTML document...
</html>
</studio_html>`;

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

function extractTag(text: string, tag: string, useLastClose = false): string | null {
	const openRe = new RegExp(`<${tag}>`, 'i');
	const openMatch = openRe.exec(text);
	if (!openMatch) return null;
	const start = openMatch.index + openMatch[0].length;
	const closeTag = `</${tag}>`;
	const lower = text.toLowerCase();
	const closeIdx = useLastClose
		? lower.lastIndexOf(closeTag.toLowerCase())
		: lower.indexOf(closeTag.toLowerCase(), start);
	if (closeIdx <= start) return null;
	return text.slice(start, closeIdx).trim();
}

function stripCodeFences(raw: string): string {
	const trimmed = raw.trim();
	const match = /^```(?:html)?\s*\n([\s\S]*?)\n?```$/i.exec(trimmed);
	return match ? match[1].trim() : trimmed;
}

function validateGeneratedHtml(html: string): string | null {
	const lower = html.toLowerCase();
	if (!lower.includes('<html') && !lower.includes('<!doctype html')) {
		return 'Generated HTML is missing document root';
	}
	if (!lower.includes('</html>')) {
		return 'Generated HTML appears truncated (missing </html>)';
	}
	const scriptOpens = (html.match(/<script\b[^>]*>/gi) ?? []).length;
	const scriptCloses = (html.match(/<\/script>/gi) ?? []).length;
	if (scriptOpens !== scriptCloses) {
		return 'Generated HTML has an unclosed <script> tag';
	}
	if (/<(?:script|link)\b[^>]*\b(?:src|href)=["']https?:\/\//i.test(html)) {
		return 'Generated HTML references an external script or stylesheet';
	}
	return null;
}

export function parseBuilderResponse(text: string, fallbackTitle: string): BuilderTurnOutput {
	const trimmed = text.trim();

	let reply: string | null = null;
	let title: string | null = null;
	let emoji: string | null = null;
	let summary: string | null = null;
	let html: string | null = null;

	// Fallback: if the model returned JSON anyway, parse it directly so inner HTML tags
	// and JSON-escaped quotes aren't misread by tag/regex extractors.
	if (trimmed.startsWith('{')) {
		try {
			const parsed = JSON.parse(trimmed) as Partial<BuilderTurnOutput>;
			reply = parsed.reply || null;
			title = parsed.title || null;
			emoji = parsed.emoji || null;
			summary = parsed.summary || null;
			html = parsed.html || null;
		} catch {
			// Fall through to retryable error below.
		}
	} else {
		// Extract <studio_html> (or raw HTML doc) first and strip it before parsing metadata tags
		// so inner HTML tags like <head><title>...</title></head> can never collide.
		html = extractTag(trimmed, 'studio_html', true);
		let metaSource = html ? trimmed.replace(/<studio_html>[\s\S]*<\/studio_html>/i, '') : trimmed;

		if (!html) {
			const docMatch = /<!doctype html>[\s\S]*<\/html>/i.exec(trimmed);
			if (docMatch) {
				html = docMatch[0];
				metaSource = trimmed.replace(docMatch[0], '');
			}
		}

		reply = extractTag(metaSource, 'reply');
		title = extractTag(metaSource, 'title');
		emoji = extractTag(metaSource, 'emoji');
		summary = extractTag(metaSource, 'summary');
	}

	if (!html) {
		throw new GeminiApiError('Gemini response was missing HTML output', { retryable: true });
	}

	const cleanHtml = stripCodeFences(html);
	const htmlError = validateGeneratedHtml(cleanHtml);
	if (htmlError) {
		throw new GeminiApiError(htmlError, { retryable: true });
	}

	return {
		reply: (reply || 'Done! I updated your creation — give it a try!').trim(),
		title: (title || fallbackTitle || 'My App').trim().slice(0, 60),
		emoji: (emoji || '🎮').trim().slice(0, 8),
		summary: (summary || 'Updated app').trim().slice(0, 80),
		html: cleanHtml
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
			temperature: 0.4
		}
	});
	const sleep = input.sleep ?? defaultSleep;

	for (let attempt = 0; ; attempt++) {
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

			return parseBuilderResponse(text, input.currentTitle);
		} catch (err) {
			const retryable = err instanceof GeminiApiError ? err.retryable : true;
			if (!retryable || attempt === MAX_ATTEMPTS - 1) throw err;
			await sleep(retryDelayMs(attempt, res));
		}
	}
}
