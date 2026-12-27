/**
 * Injects a tiny single-line error reporter into sandboxed HTML so runtime JS
 * errors are posted back to the Studio parent frame without relaxing CSP.
 */
export function injectSandboxErrorReporter(html: string, versionId: string): string {
	const safeId = JSON.stringify(versionId).replaceAll('<', '\\u003c');
	const snippet = `<script>(function(){var n=0;function r(m,l){if(n++>=3)return;try{window.parent.postMessage({type:"studio:sandbox-error",versionId:${safeId},message:String(m||"Script error").slice(0,300),line:Number(l)||0},"*");}catch(e){}}window.addEventListener("error",function(e){r(e.message||(e.error&&e.error.message)||"Script error",e.lineno);});window.addEventListener("unhandledrejection",function(e){var x=e.reason;r((x&&x.message)||x||"Unhandled error",0);});})();</script>`;

	const target =
		/<head(?:\s[^>]*)?>/i.exec(html) ??
		/<html(?:\s[^>]*)?>/i.exec(html) ??
		/<!doctype[^>]*>/i.exec(html);
	if (target) {
		const idx = target.index + target[0].length;
		return `${html.slice(0, idx)}${snippet}${html.slice(idx)}`;
	}
	return `${snippet}${html}`;
}
