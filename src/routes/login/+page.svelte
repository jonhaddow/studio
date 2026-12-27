<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let code = $state('');
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Sign in · Studio</title>
</svelte:head>

<div class="grid min-h-screen place-items-center p-4 sm:p-8">
	<div class="w-full max-w-4xl">
		<div class="studio-card grid overflow-hidden md:grid-cols-5">
			<!-- Left brand panel -->
			<div class="flex flex-col justify-between bg-[#5b4bff] p-8 text-white md:col-span-2">
				<div>
					<div
						class="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl shadow-[0_4px_0_#3d2ed4]"
					>
						⚡
					</div>
					<h1 class="font-display text-4xl font-extrabold leading-tight">Studio</h1>
					<p class="mt-3 text-base font-medium text-indigo-100">
						Dream up games, drawing pads, and quizzes — then play and remix them right on your iPad.
					</p>
				</div>

				<div class="mt-8 space-y-4">
					<div class="flex flex-wrap gap-2 text-xs font-bold text-indigo-100">
						<span class="rounded-full bg-white/15 px-3 py-1">🎨 Safe sandbox</span>
						<span class="rounded-full bg-white/15 px-3 py-1">🎤 Voice ideas</span>
						<span class="rounded-full bg-white/15 px-3 py-1">🕹️ Family arcade</span>
					</div>
					<a
						href="/?tab=arcade"
						class="btn-tactile btn-white inline-flex px-4 py-2 text-xs no-underline"
					>
						🕹️ Browse the Arcade →
					</a>
				</div>
			</div>

			<!-- Right pairing & parent panel -->
			<div class="flex flex-col justify-between p-8 md:col-span-3">
				<div>
					<span
						class="inline-block rounded-full bg-[#eff4ff] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#5b4bff]"
					>
						Kids &amp; iPads
					</span>
					<h2 class="font-display mt-3 text-2xl font-extrabold text-[#1a1744]">
						Enter your 6-digit code
					</h2>
					<p class="mt-1 text-sm font-medium text-[#5a5d82]">
						Ask a grown-up for a pairing code from Parent Mode to connect this iPad.
					</p>

					<form
						method="POST"
						action="?/pair"
						class="mt-5 space-y-4"
						use:enhance={() => {
							submitting = true;
							return async ({ update }) => {
								submitting = false;
								await update();
							};
						}}
					>
						<div>
							<label for="pair-code" class="sr-only">6-digit pairing code</label>
							<input
								id="pair-code"
								name="code"
								type="text"
								inputmode="numeric"
								autocomplete="one-time-code"
								maxlength="6"
								placeholder="123456"
								bind:value={code}
								class="studio-input font-mono w-full text-center text-3xl font-extrabold tracking-[0.4em]"
								required
							/>
						</div>

						{#if form?.pairError}
							<p
								role="alert"
								class="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700"
							>
								{form.pairError}
							</p>
						{/if}

						<button
							type="submit"
							disabled={submitting || code.replace(/\D/g, '').length < 6}
							class="btn-tactile btn-emerald w-full py-3.5 text-base"
						>
							{submitting ? 'Connecting…' : 'Start Building →'}
						</button>
					</form>
				</div>

				<div class="mt-8 border-t-2 border-dashed border-[#dce7ff] pt-6">
					<p class="text-xs font-extrabold uppercase tracking-wider text-[#5a5d82]">Grown-ups</p>
					{#if data.error}
						<p
							role="alert"
							class="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700"
						>
							{data.error}
						</p>
					{/if}
					<div class="mt-3 flex flex-wrap items-center gap-2.5">
						<a
							href="/auth/google?next={encodeURIComponent(data.next)}"
							class="btn-tactile btn-white px-4 py-2.5 text-sm no-underline"
						>
							Sign in with Google
						</a>
						{#each data.devUsers as u (u.email)}
							<form method="POST" action="?/dev">
								<input type="hidden" name="email" value={u.email} />
								<input type="hidden" name="next" value={data.next} />
								<button type="submit" class="btn-tactile btn-violet px-4 py-2.5 text-sm">
									Sign in as {u.name}
								</button>
							</form>
						{/each}
					</div>
				</div>
			</div>
		</div>
	</div>
</div>
