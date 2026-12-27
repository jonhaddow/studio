import { describe, expect, it } from 'vitest';
import { injectSandboxErrorReporter } from './sandbox.ts';

describe('injectSandboxErrorReporter', () => {
	it('injects right after <head> on a single line without shifting script line numbers', () => {
		const html =
			'<!doctype html>\n<html>\n<head>\n<title>Hi</title>\n</head>\n<body></body>\n</html>';
		const out = injectSandboxErrorReporter(html, 'ver-123');
		expect(out).toContain('<head><script>');
		expect(out).toContain('"studio:sandbox-error"');
		expect(out).toContain('versionId:"ver-123"');
		expect(out.split('\n').length).toBe(html.split('\n').length);
	});

	it('inserts after <html> or <!doctype> when <head> is omitted so Quirks Mode is avoided', () => {
		const html = '<!doctype html><html><body><script>boom()</script></body></html>';
		const out = injectSandboxErrorReporter(html, 'v1');
		expect(out.startsWith('<!doctype html><html><script>')).toBe(true);
		expect(out.endsWith('<body><script>boom()</script></body></html>')).toBe(true);
	});

	it('prepends when no <head>, <html>, or <!doctype> tag exists', () => {
		const html = '<body><script>boom()</script></body>';
		const out = injectSandboxErrorReporter(html, 'v1');
		expect(out.startsWith('<script>')).toBe(true);
		expect(out.endsWith(html)).toBe(true);
	});

	it('escapes < inside versionId to prevent closing the script tag', () => {
		const out = injectSandboxErrorReporter('<head></head>', '</script><img src=x>');
		expect(out).not.toContain('</script><img');
		expect(out).toContain('\\u003c/script>');
	});
});
