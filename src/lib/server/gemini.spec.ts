import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiApiError, generateAppTurn, parseBuilderResponse } from './gemini.ts';

function geminiTextResponse(text: string) {
	return new Response(
		JSON.stringify({
			candidates: [{ content: { parts: [{ text }] } }]
		}),
		{ status: 200, headers: { 'Content-Type': 'application/json' } }
	);
}

const VALID_TAGGED_RESPONSE = `<plan>
- Move ship with pointer/touch drag
- Tap to fire rainbow lasers with particle bursts
- Escalating alien waves and score HUD
- Game over overlay with one-tap Play Again
</plan>
<title>Laser Game</title>
<emoji>🚀</emoji>
<summary>Added lasers</summary>
<reply>Added lasers!</reply>
<studio_html>
<!doctype html>
<html><head><title>Laser Game Inner</title></head><body><h1>Hi</h1><script>console.log('ok');</script></body></html>
</studio_html>`;

describe('parseBuilderResponse', () => {
	it('parses tagged output with a mini plan and raw HTML', () => {
		const res = parseBuilderResponse(VALID_TAGGED_RESPONSE, 'Fallback');
		expect(res.title).toBe('Laser Game');
		expect(res.emoji).toBe('🚀');
		expect(res.summary).toBe('Added lasers');
		expect(res.reply).toBe('Added lasers!');
		expect(res.html).toContain('<!doctype html>');
		expect(res.html).not.toContain('<plan>');
	});

	it('strips accidental markdown code fences inside <studio_html>', () => {
		const wrapped = `<reply>Fixed!</reply><studio_html>\n\`\`\`html\n<!doctype html><html><body>Hi</body></html>\n\`\`\`\n</studio_html>`;
		const res = parseBuilderResponse(wrapped, 'Fallback');
		expect(res.html).toBe('<!doctype html><html><body>Hi</body></html>');
	});

	it('falls back to raw HTML document if <studio_html> wrapper is omitted', () => {
		const raw = `<reply>Here you go!</reply>\n<!doctype html><html><body>Play</body></html>`;
		const res = parseBuilderResponse(raw, 'My Game');
		expect(res.title).toBe('My Game');
		expect(res.html).toBe('<!doctype html><html><body>Play</body></html>');
	});

	it('parses JSON fallback before raw HTML regex when Gemini returns JSON anyway', () => {
		const json = JSON.stringify({
			reply: 'Built it!',
			title: 'JSON App',
			emoji: '✨',
			summary: 'JSON fallback',
			html: '<!doctype html>\n<html><head><title>JSON</title></head><body data-x="1">Hi</body></html>'
		});
		const res = parseBuilderResponse(json, 'Fallback');
		expect(res.title).toBe('JSON App');
		expect(res.html).toContain('data-x="1"');
		expect(res.html).not.toContain('\\"');
	});

	it('rejects truncated HTML missing </html> as retryable', () => {
		const truncated = `<reply>Hi</reply><studio_html><!doctype html><html><body><script>let x = 1;`;
		expect(() => parseBuilderResponse(truncated, 'My Game')).toThrowError(GeminiApiError);
	});

	it('rejects HTML with unclosed <script> tags as retryable', () => {
		const unclosed = `<reply>Hi</reply><studio_html><!doctype html><html><body><script>let x = 1;</body></html></studio_html>`;
		expect(() => parseBuilderResponse(unclosed, 'My Game')).toThrowError(/unclosed <script>/i);
	});

	it('rejects HTML referencing external CDN scripts as retryable', () => {
		const cdn = `<reply>Hi</reply><studio_html><!doctype html><html><head><script src="https://cdn.example.com/lib.js"></script></head><body></body></html></studio_html>`;
		expect(() => parseBuilderResponse(cdn, 'My Game')).toThrowError(/external script/i);
	});
});

describe('generateAppTurn retries', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('retries transient 503 errors and succeeds on a later attempt', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response('overloaded', { status: 503 }))
			.mockResolvedValueOnce(geminiTextResponse(VALID_TAGGED_RESPONSE));
		vi.stubGlobal('fetch', fetchMock);
		const delays: number[] = [];

		const result = await generateAppTurn({
			prompt: 'Add lasers',
			currentHtml: null,
			currentTitle: 'My App',
			history: [],
			apiKey: 'test-key',
			model: 'gemini-3.5-flash-lite',
			sleep: async (ms) => {
				delays.push(ms);
			}
		});

		expect(result.reply).toBe('Added lasers!');
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(delays).toEqual([1000]);

		// Verify raw text mode (no JSON responseMimeType) and lower temperature.
		const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
		const reqBody = JSON.parse(String(init?.body)) as {
			generationConfig: { responseMimeType?: string; temperature?: number };
		};
		expect(reqBody.generationConfig.responseMimeType).toBeUndefined();
		expect(reqBody.generationConfig.temperature).toBe(0.4);
	});

	it('retries truncated or malformed responses', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				geminiTextResponse('<reply>Oops</reply><studio_html><!doctype html><html><body>cut off')
			)
			.mockResolvedValueOnce(geminiTextResponse(VALID_TAGGED_RESPONSE));
		vi.stubGlobal('fetch', fetchMock);

		const result = await generateAppTurn({
			prompt: 'Add lasers',
			currentHtml: null,
			currentTitle: 'My App',
			history: [],
			apiKey: 'test-key',
			model: 'gemini-3.5-flash-lite',
			sleep: async () => {}
		});

		expect(result.title).toBe('Laser Game');
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('does not retry non-retryable 400 errors', async () => {
		const fetchMock = vi.fn().mockResolvedValueOnce(new Response('bad request', { status: 400 }));
		vi.stubGlobal('fetch', fetchMock);

		await expect(
			generateAppTurn({
				prompt: 'Add lasers',
				currentHtml: null,
				currentTitle: 'My App',
				history: [],
				apiKey: 'test-key',
				model: 'gemini-3.5-flash-lite',
				sleep: async () => {}
			})
		).rejects.toMatchObject({ name: 'GeminiApiError', status: 400 });
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('throws GeminiApiError with status 429 after exhausting retries', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() =>
				Promise.resolve(
					new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } })
				)
			);
		vi.stubGlobal('fetch', fetchMock);
		const delays: number[] = [];

		let caught: unknown;
		try {
			await generateAppTurn({
				prompt: 'Add lasers',
				currentHtml: null,
				currentTitle: 'My App',
				history: [],
				apiKey: 'test-key',
				model: 'gemini-3.5-flash-lite',
				sleep: async (ms) => {
					delays.push(ms);
				}
			});
		} catch (err) {
			caught = err;
		}

		expect(caught).toBeInstanceOf(GeminiApiError);
		expect((caught as GeminiApiError).status).toBe(429);
		expect(fetchMock).toHaveBeenCalledTimes(3);
		expect(delays).toEqual([2000, 2000]);
	});
});
