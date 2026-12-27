<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let signedIn = $derived(Boolean(data.parent || data.kid));

	let promptText = $state('');
	let building = $state(false);
	let reloadKey = $state(0);
	let fullscreen = $state(false);
	let listening = $state(false);
	let mobilePane = $state<'play' | 'build'>('play');
	let confirmingDelete = $state(false);
	let messagesEl = $state<HTMLDivElement | null>(null);
	let iframeEl = $state<HTMLIFrameElement | null>(null);
	let sandboxError = $state<{ message: string; line: number } | null>(null);

	$effect(() => {
		if (data.startPlay) fullscreen = true;
	});

	$effect(() => {
		void data.project.currentVersionId;
		void reloadKey;
		sandboxError = null;
	});

	$effect(() => {
		function onMessage(ev: MessageEvent) {
			if (!iframeEl || ev.source !== iframeEl.contentWindow) return;
			const payload = ev.data as {
				type?: unknown;
				versionId?: unknown;
				message?: unknown;
				line?: unknown;
			} | null;
			if (!payload || payload.type !== 'studio:sandbox-error') return;
			if (payload.versionId !== data.project.currentVersionId) return;
			const msg = typeof payload.message === 'string' ? payload.message.trim() : '';
			if (!msg) return;
			sandboxError = {
				message: msg.slice(0, 300),
				line: typeof payload.line === 'number' && Number.isFinite(payload.line) ? payload.line : 0
			};
		}
		window.addEventListener('message', onMessage);
		return () => window.removeEventListener('message', onMessage);
	});

	let fixPrompt = $derived(
		sandboxError
			? `Fix this JavaScript error so the app works properly: "${sandboxError.message}"${sandboxError.line > 0 ? ` (line ${sandboxError.line})` : ''}. Keep all existing features.`
			: ''
	);

	$effect(() => {
		void data.messages.length;
		void building;
		void mobilePane;
		void tick().then(() => {
			if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
		});
	});

	let currentIdx = $derived(data.versions.findIndex((v) => v.id === data.project.currentVersionId));
	let undoVersion = $derived(
		currentIdx >= 0 && currentIdx + 1 < data.versions.length ? data.versions[currentIdx + 1] : null
	);

	const QUICK_IDEAS = [
		'Make a jumping dinosaur game with cacti',
		'Make a rainbow piano I can tap on my iPad',
		'Make a virtual pet dragon I can feed and play with',
		'Make a bubble-popping game with funny sounds'
	];

	interface SpeechRecognitionEventLike {
		results: ArrayLike<ArrayLike<{ transcript: string }>>;
	}

	interface SpeechRecognitionLike {
		lang: string;
		interimResults: boolean;
		maxAlternatives: number;
		onresult: ((event: SpeechRecognitionEventLike) => void) | null;
		onerror: (() => void) | null;
		onend: (() => void) | null;
		start(): void;
		stop(): void;
	}

	let activeRecognition: SpeechRecognitionLike | null = null;

	function toggleVoice() {
		if (listening && activeRecognition) {
			activeRecognition.stop();
			listening = false;
			return;
		}
		const w = window as unknown as {
			SpeechRecognition?: new () => SpeechRecognitionLike;
			webkitSpeechRecognition?: new () => SpeechRecognitionLike;
		};
		const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
		if (!Ctor) return;

		const rec = new Ctor();
		rec.lang = 'en-GB';
		rec.interimResults = false;
		rec.maxAlternatives = 1;
		rec.onresult = (ev) => {
			const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
			if (spoken) promptText = promptText ? `${promptText} ${spoken}` : spoken;
		};
		rec.onerror = () => {
			listening = false;
		};
		rec.onend = () => {
			listening = false;
		};
		activeRecognition = rec;
		listening = true;
		rec.start();
	}
</script>

<svelte:head>
	<title>{data.project.title} · Studio</title>
</svelte:head>

<div class="mx-auto max-w-7xl px-4 py-4 sm:px-6">
	<!-- Project toolbar -->
	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<a
				href={signedIn && !data.canEdit ? '/?tab=arcade' : '/'}
				class="btn-tactile btn-white px-3.5 py-2 text-sm no-underline"
			>
				{data.canEdit ? '← Back' : '← Arcade'}
			</a>
			<div class="flex items-center gap-2">
				<span class="text-2xl">{data.project.emoji}</span>
				<h1 class="font-display text-xl font-extrabold sm:text-2xl">{data.project.title}</h1>
				{#if !data.canEdit}
					<span
						class="inline-flex items-center gap-1 rounded-full bg-[#eff4ff] px-2.5 py-0.5 text-xs font-extrabold text-[#1a1744]"
					>
						<span>{data.project.kidAvatar}</span>
						<span>{data.project.kidName}</span>
					</span>
				{/if}
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if data.canEdit && data.usage}
				<span
					class="rounded-full border-2 border-[#c7d6ff] bg-white px-3 py-1 text-xs font-extrabold text-[#5b4bff]"
				>
					✨ {data.usage.remaining} left today
				</span>
			{/if}

			{#if data.project.currentVersionId}
				<button
					type="button"
					onclick={() => reloadKey++}
					class="btn-tactile btn-white px-3.5 py-2 text-xs"
				>
					↻ Restart
				</button>
				<button
					type="button"
					onclick={() => (fullscreen = true)}
					class="btn-tactile btn-emerald px-3.5 py-2 text-xs"
				>
					⛶ Fullscreen
				</button>
			{/if}

			{#if data.canEdit}
				<form method="POST" action="?/toggleShare" use:enhance>
					<button
						type="submit"
						class="btn-tactile px-3.5 py-2 text-xs {data.project.shared
							? 'btn-violet'
							: 'btn-white'}"
					>
						{data.project.shared ? '🕹️ In Arcade' : 'Share to Arcade'}
					</button>
				</form>
				{#if confirmingDelete}
					<div
						class="flex items-center gap-1.5 rounded-2xl border-2 border-red-200 bg-red-50 px-2.5 py-1"
					>
						<span class="text-xs font-extrabold text-red-700">Delete?</span>
						<button
							type="button"
							onclick={() => (confirmingDelete = false)}
							class="btn-tactile btn-white px-2.5 py-1 text-xs"
						>
							Cancel
						</button>
						<form method="POST" action="?/delete">
							<button type="submit" class="btn-tactile btn-coral px-2.5 py-1 text-xs">
								Yes, delete
							</button>
						</form>
					</div>
				{:else}
					<button
						type="button"
						onclick={() => (confirmingDelete = true)}
						class="btn-tactile btn-white px-3.5 py-2 text-xs text-red-600"
					>
						🗑️ Delete
					</button>
				{/if}
			{:else if signedIn}
				<form method="POST" action="?/remix">
					<button type="submit" class="btn-tactile btn-violet px-4 py-2 text-xs">
						Remix into my Workshop
					</button>
				</form>
			{/if}
		</div>
	</div>

	<!-- Narrow screen pane toggle -->
	{#if data.canEdit}
		<div class="mb-3 flex gap-2 lg:hidden">
			<button
				type="button"
				onclick={() => (mobilePane = 'play')}
				class="btn-tactile flex-1 py-2 text-sm {mobilePane === 'play'
					? 'btn-emerald'
					: 'btn-white'}"
			>
				▶ Play
			</button>
			<button
				type="button"
				onclick={() => (mobilePane = 'build')}
				class="btn-tactile flex-1 py-2 text-sm {mobilePane === 'build'
					? 'btn-violet'
					: 'btn-white'}"
			>
				✨ Build ({data.messages.length})
			</button>
		</div>
	{/if}

	<!-- Main iPad split-pane workspace -->
	<div class="grid gap-4 {data.canEdit ? 'lg:grid-cols-12' : ''}">
		<!-- Preview pane -->
		<section
			class="{data.canEdit ? 'lg:col-span-7' : ''} {data.canEdit && mobilePane !== 'play'
				? 'hidden lg:block'
				: ''}"
		>
			<div
				class={fullscreen
					? 'fixed inset-0 z-50 flex flex-col bg-[#0f1024]'
					: 'studio-card relative flex h-[68vh] min-h-[420px] flex-col overflow-hidden lg:h-[76vh]'}
			>
				{#if fullscreen}
					<div class="flex items-center justify-between bg-[#1a1744] px-4 py-2.5 text-white">
						<div class="flex items-center gap-2 font-display font-extrabold">
							<span>{data.project.emoji}</span>
							<span>{data.project.title}</span>
						</div>
						<div class="flex items-center gap-2">
							<button
								type="button"
								onclick={() => reloadKey++}
								class="btn-tactile btn-white px-3 py-1.5 text-xs"
							>
								↻ Restart
							</button>
							<button
								type="button"
								onclick={() => (fullscreen = false)}
								class="btn-tactile btn-violet px-3.5 py-1.5 text-xs"
							>
								{data.canEdit ? '← Back to Builder' : '✕ Exit Fullscreen'}
							</button>
						</div>
					</div>
				{/if}

				{#if data.project.currentVersionId}
					{#key `${data.project.currentVersionId}-${reloadKey}`}
						<iframe
							bind:this={iframeEl}
							title={data.project.title}
							src="/sandbox/{data.project.currentVersionId}"
							sandbox="allow-scripts"
							class="h-full w-full flex-1 border-0 bg-white"
						></iframe>
					{/key}
					{#if sandboxError && data.canEdit}
						<div
							role="alert"
							class="absolute right-3 bottom-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-3.5 py-2.5 shadow-lg backdrop-blur-xs"
						>
							<div class="min-w-0 flex-1">
								<p class="text-xs font-extrabold text-amber-950">
									🔧 Oops, something got stuck in your app!
								</p>
								<p class="truncate font-mono text-[11px] font-semibold text-amber-800">
									{sandboxError.message}
								</p>
							</div>
							<div class="flex items-center gap-1.5">
								<form
									method="POST"
									action="?/prompt"
									use:enhance={() => {
										building = true;
										return async ({ result, update }) => {
											building = false;
											if (result.type === 'success') {
												sandboxError = null;
											} else {
												fullscreen = false;
												mobilePane = 'build';
											}
											await update();
										};
									}}
								>
									<input type="hidden" name="prompt" value={fixPrompt} />
									<button
										type="submit"
										disabled={building}
										class="btn-tactile btn-violet px-3.5 py-1.5 text-xs"
									>
										{building ? 'Fixing…' : '✨ Fix it!'}
									</button>
								</form>
								<button
									type="button"
									onclick={() => (sandboxError = null)}
									aria-label="Dismiss error"
									class="btn-tactile btn-white px-2 py-1.5 text-xs"
								>
									✕
								</button>
							</div>
						</div>
					{/if}
				{:else}
					<div class="grid h-full place-items-center p-8 text-center">
						<div class="max-w-sm space-y-3">
							<div class="text-5xl">✨</div>
							<h2 class="font-display text-2xl font-extrabold">Your canvas is ready!</h2>
							<p class="text-sm font-medium text-[#5a5d82]">
								Tell Studio what to build on the right — or tap one of the quick ideas to start.
							</p>
						</div>
					</div>
				{/if}
			</div>
		</section>

		<!-- AI Builder & Undo pane -->
		{#if data.canEdit}
			<section
				class="studio-card flex h-[68vh] min-h-[420px] flex-col overflow-hidden lg:col-span-5 lg:h-[76vh] {mobilePane !==
				'build'
					? 'hidden lg:flex'
					: ''}"
			>
				<!-- Version / Undo bar -->
				<div
					class="flex items-center justify-between gap-2 border-b-2 border-[#eff4ff] bg-[#f7faff] px-4 py-2.5"
				>
					<span class="text-xs font-extrabold uppercase tracking-wider text-[#5a5d82]">
						Builder Chat
					</span>
					<div class="flex items-center gap-2">
						{#if undoVersion}
							<form method="POST" action="?/restore" use:enhance>
								<input type="hidden" name="versionId" value={undoVersion.id} />
								<button type="submit" class="btn-tactile btn-white px-3 py-1 text-xs">
									↩ Undo
								</button>
							</form>
						{/if}
						{#if data.versions.length > 1}
							<span class="text-xs font-bold text-[#5a5d82]">
								v{data.versions.length - currentIdx} / {data.versions.length}
							</span>
						{/if}
					</div>
				</div>

				<!-- Messages list -->
				<div
					bind:this={messagesEl}
					data-testid="builder-messages"
					class="flex-1 space-y-3 overflow-y-auto p-4"
				>
					{#if data.messages.length === 0}
						<div class="space-y-3">
							<p class="text-sm font-bold text-[#5a5d82]">Try asking Studio:</p>
							<div class="flex flex-wrap gap-2">
								{#each QUICK_IDEAS as idea (idea)}
									<button
										type="button"
										onclick={() => (promptText = idea)}
										class="cursor-pointer rounded-2xl border-2 border-[#c7d6ff] bg-[#eff4ff] px-3.5 py-2 text-left text-xs font-bold text-[#1a1744] hover:border-[#5b4bff]"
									>
										{idea}
									</button>
								{/each}
							</div>
						</div>
					{:else}
						{#each data.messages as m (m.id)}
							<div class="flex {m.role === 'user' ? 'justify-end' : 'justify-start'}">
								<div
									class="max-w-[88%] rounded-2xl px-4 py-2.5 text-sm font-semibold leading-relaxed {m.role ===
									'user'
										? 'bg-[#5b4bff] text-white'
										: 'border-2 border-[#dce7ff] bg-[#f7faff] text-[#1a1744]'}"
								>
									{m.content}
								</div>
							</div>
						{/each}
					{/if}

					{#if building}
						<div class="flex justify-start">
							<div
								class="rounded-2xl border-2 border-[#c7d6ff] bg-[#eff4ff] px-4 py-2.5 text-sm font-extrabold text-[#5b4bff]"
							>
								✨ Building your idea…
							</div>
						</div>
					{/if}
				</div>

				<!-- Prompt form + Voice mic -->
				<div class="border-t-2 border-[#eff4ff] bg-[#f7faff] p-3">
					{#if form?.error}
						<p
							role="alert"
							class="mb-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
						>
							{form.error}
						</p>
					{/if}

					<form
						method="POST"
						action="?/prompt"
						class="flex items-end gap-2"
						use:enhance={() => {
							building = true;
							return async ({ result, update }) => {
								building = false;
								if (result.type === 'success') {
									promptText = '';
									mobilePane = 'play';
								}
								await update();
							};
						}}
					>
						<button
							type="button"
							onclick={toggleVoice}
							aria-label={listening ? 'Stop listening' : 'Speak your idea'}
							title="Speak your idea"
							class="btn-tactile h-12 w-12 shrink-0 text-lg {listening
								? 'btn-coral animate-pulse'
								: 'btn-white'}"
						>
							🎤
						</button>

						<textarea
							name="prompt"
							rows="2"
							bind:value={promptText}
							disabled={building}
							placeholder="Tell Studio what to build or change…"
							class="studio-input flex-1 resize-none text-sm leading-snug"
							required></textarea>

						<button
							type="submit"
							disabled={building || !promptText.trim()}
							class="btn-tactile btn-violet h-12 shrink-0 px-4 text-sm"
						>
							{building ? '…' : 'Build'}
						</button>
					</form>
				</div>
			</section>
		{/if}
	</div>
</div>
