import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiApiError, generateAppTurn } from './gemini.ts';

function geminiOkResponse(payload: Record<string, string>) {
	return new Response(
		JSON.stringify({
			candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }]
		}),
		{ status: 200, headers: { 'Content-Type': 'application/json' } }
	);
}

const VALID_PAYLOAD = {
	reply: 'Added lasers!',
	title: 'Laser Game',
	emoji: '🚀',
	summary: 'Added lasers',
	html: '<!doctype html><html><body>Hi</body></html>'
};

describe('generateAppTurn retries', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('retries transient 503 errors and succeeds on a later attempt', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response('overloaded', { status: 503 }))
			.mockResolvedValueOnce(geminiOkResponse(VALID_PAYLOAD));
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
	});

	it('retries malformed JSON responses', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(
					JSON.stringify({
						candidates: [{ content: { parts: [{ text: '{"reply":"truncated' }] } }]
					}),
					{ status: 200 }
				)
			)
			.mockResolvedValueOnce(geminiOkResponse(VALID_PAYLOAD));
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
