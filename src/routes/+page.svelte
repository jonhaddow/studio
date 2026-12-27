<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let selectedKidId = $state<number | null>(null);
	let effectiveKidId = $derived(selectedKidId ?? data.activeKidId);
	let confirmingDeleteId = $state<string | null>(null);
</script>

<svelte:head>
	<title>{data.tab === 'arcade' ? 'Family Arcade' : 'Workshop'} · Studio</title>
</svelte:head>

<div class="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
	{#if form?.error}
		<div
			role="alert"
			class="rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700"
		>
			{form.error}
		</div>
	{/if}

	{#if data.parent && data.kids.length === 0}
		<div class="studio-card flex flex-wrap items-center justify-between gap-4 p-6">
			<div>
				<h1 class="font-display text-2xl font-extrabold">Welcome to Studio!</h1>
				<p class="mt-1 text-sm font-medium text-[#5a5d82]">
					Add your first kid profile in Parent Mode to generate an iPad pairing code and start
					building.
				</p>
			</div>
			<a href="/parent" class="btn-tactile btn-violet px-5 py-3 text-sm no-underline">
				Open Parent Mode →
			</a>
		</div>
	{/if}

	{#if data.tab === 'arcade'}
		<section class="space-y-4">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<span
						class="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800"
					>
						Family Arcade
					</span>
					<h1 class="font-display mt-2 text-3xl font-extrabold sm:text-4xl">
						Play what everyone built
					</h1>
				</div>
				{#if data.parent && data.kids.length > 1}
					<label class="flex items-center gap-2 text-xs font-bold text-[#5a5d82]">
						<span>Remix as</span>
						<select
							class="studio-input py-1.5 text-sm"
							value={effectiveKidId ?? ''}
							onchange={(e) => (selectedKidId = Number(e.currentTarget.value))}
						>
							{#each data.kids as k (k.id)}
								<option value={k.id}>{k.avatar} {k.name}</option>
							{/each}
						</select>
					</label>
				{/if}
			</div>

			{#if data.arcade.length === 0}
				<div class="studio-card p-10 text-center">
					<div class="text-5xl">🕹️</div>
					<h2 class="font-display mt-3 text-2xl font-extrabold">The Arcade is waiting!</h2>
					{#if data.parent || data.kid}
						<p class="mt-1 text-sm font-medium text-[#5a5d82]">
							Build something in your Workshop and tap “Share to Arcade” so everyone can play it
							here.
						</p>
						<a href="/" class="btn-tactile btn-violet mt-5 px-5 py-3 text-sm no-underline">
							Go to Workshop
						</a>
					{:else}
						<p class="mt-1 text-sm font-medium text-[#5a5d82]">
							No creations have been shared here yet — check back soon!
						</p>
					{/if}
				</div>
			{:else}
				<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{#each data.arcade as item (item.id)}
						<div class="studio-card flex flex-col justify-between p-5">
							<div class="flex items-start justify-between gap-3">
								<div
									class="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#eff4ff] text-3xl"
								>
									{item.emoji}
								</div>
								<span
									class="inline-flex items-center gap-1.5 rounded-full bg-[#eff4ff] px-3 py-1 text-xs font-extrabold text-[#1a1744]"
								>
									<span>{item.kidAvatar}</span>
									<span>{item.kidName}</span>
								</span>
							</div>

							<h2 class="font-display mt-4 text-xl font-extrabold">{item.title}</h2>

							<div class="mt-5 flex items-center gap-2.5">
								<a
									href="/project/{item.id}?play=1"
									class="btn-tactile btn-emerald flex-1 py-2.5 text-sm no-underline"
								>
									▶ Play
								</a>
								{#if effectiveKidId}
									<form method="POST" action="?/remix">
										<input type="hidden" name="projectId" value={item.id} />
										<input type="hidden" name="kidId" value={effectiveKidId} />
										<button type="submit" class="btn-tactile btn-white px-4 py-2.5 text-sm">
											Remix
										</button>
									</form>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	{:else}
		<!-- Workshop header + new creation hero -->
		<section class="studio-card overflow-hidden p-6 sm:p-7">
			<div class="flex flex-wrap items-center justify-between gap-4">
				<div>
					<h1 class="font-display text-3xl font-extrabold sm:text-4xl">
						{data.kid ? `${data.kid.avatar} ${data.kid.name}’s Workshop` : 'Family Workshop'}
					</h1>
					<p class="mt-1 text-sm font-medium text-[#5a5d82]">
						Start a brand-new game from scratch, or remix a starter kit below.
					</p>
				</div>

				<div class="flex flex-wrap items-center gap-3">
					{#if data.usage}
						<span
							class="rounded-full border-2 border-[#c7d6ff] bg-[#eff4ff] px-3.5 py-1.5 text-xs font-extrabold text-[#5b4bff]"
						>
							✨ {data.usage.remaining} / {data.usage.limit} ideas left today
						</span>
					{/if}
					{#if data.parent && data.kids.length > 1}
						<select
							aria-label="Build as kid"
							class="studio-input py-1.5 text-sm"
							value={effectiveKidId ?? ''}
							onchange={(e) => (selectedKidId = Number(e.currentTarget.value))}
						>
							{#each data.kids as k (k.id)}
								<option value={k.id}>{k.avatar} {k.name}</option>
							{/each}
						</select>
					{/if}
				</div>
			</div>

			{#if effectiveKidId}
				<form method="POST" action="?/newBlank" class="mt-5 flex flex-col gap-3 sm:flex-row">
					<input type="hidden" name="kidId" value={effectiveKidId} />
					<input
						name="title"
						type="text"
						maxlength="60"
						placeholder="Name your new game or app (e.g. Dragon Jumper)…"
						class="studio-input flex-1 text-base"
					/>
					<button type="submit" class="btn-tactile btn-violet px-6 py-3 text-base">
						+ New Creation
					</button>
				</form>
			{/if}
		</section>

		<!-- Kid's existing projects -->
		<section class="space-y-4">
			<h2 class="font-display text-2xl font-extrabold">Your Creations</h2>
			{#if data.projects.length === 0}
				<div class="studio-card p-8 text-center">
					<p class="text-base font-bold text-[#5a5d82]">
						No creations yet — pick a starter kit below or tap “+ New Creation” above!
					</p>
				</div>
			{:else}
				<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{#each data.projects as item (item.id)}
						<div
							class="studio-card group flex flex-col justify-between p-5 transition-transform hover:-translate-y-0.5"
						>
							<a href="/project/{item.id}" class="block flex-1 no-underline">
								<div class="flex items-start justify-between gap-3">
									<div class="grid h-14 w-14 place-items-center rounded-2xl bg-[#eff4ff] text-3xl">
										{item.emoji}
									</div>
									<div class="flex flex-wrap justify-end gap-1.5">
										{#if item.shared}
											<span
												class="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-800"
											>
												🕹️ In Arcade
											</span>
										{/if}
										{#if data.parent}
											<span
												class="rounded-full bg-[#eff4ff] px-2.5 py-1 text-xs font-extrabold text-[#5a5d82]"
											>
												{item.kidAvatar}
												{item.kidName}
											</span>
										{/if}
									</div>
								</div>

								<div class="mt-4">
									<h3
										class="font-display text-xl font-extrabold text-[#1a1744] group-hover:text-[#5b4bff]"
									>
										{item.title}
									</h3>
								</div>
							</a>

							{#if confirmingDeleteId === item.id}
								<div
									class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#eff4ff] pt-3"
								>
									<span class="text-xs font-extrabold text-red-700">Delete this creation?</span>
									<div class="flex items-center gap-1.5">
										<button
											type="button"
											onclick={() => (confirmingDeleteId = null)}
											class="btn-tactile btn-white px-2.5 py-1 text-xs"
										>
											Cancel
										</button>
										<form
											method="POST"
											action="?/delete"
											use:enhance={() => {
												return async ({ update }) => {
													confirmingDeleteId = null;
													await update();
												};
											}}
										>
											<input type="hidden" name="projectId" value={item.id} />
											<button type="submit" class="btn-tactile btn-coral px-2.5 py-1 text-xs">
												Delete
											</button>
										</form>
									</div>
								</div>
							{:else}
								<div class="mt-4 flex items-center justify-between gap-2">
									<a
										href="/project/{item.id}"
										class="text-xs font-bold text-[#5a5d82] no-underline group-hover:text-[#5b4bff]"
									>
										{item.currentVersionId ? 'Tap to play & edit →' : 'Ready for your first idea →'}
									</a>
									<button
										type="button"
										onclick={() => (confirmingDeleteId = item.id)}
										aria-label="Delete {item.title}"
										title="Delete {item.title}"
										class="btn-tactile btn-white px-2.5 py-1 text-xs text-red-600"
									>
										🗑️
									</button>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<!-- Starter templates -->
		{#if effectiveKidId}
			<section class="space-y-4">
				<div>
					<h2 class="font-display text-2xl font-extrabold">Starter Kits</h2>
					<p class="text-sm font-medium text-[#5a5d82]">
						Tap any kit to load a working game and remix it however you like.
					</p>
				</div>
				<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{#each data.templates as tpl (tpl.id)}
						<form method="POST" action="?/fromTemplate" class="flex">
							<input type="hidden" name="templateId" value={tpl.id} />
							<input type="hidden" name="kidId" value={effectiveKidId} />
							<button
								type="submit"
								class="studio-card flex w-full cursor-pointer flex-col justify-between p-5 text-left transition-transform hover:-translate-y-0.5"
							>
								<div>
									<div
										class="grid h-12 w-12 place-items-center rounded-2xl text-2xl text-white"
										style="background-color: {tpl.accent}"
									>
										{tpl.emoji}
									</div>
									<h3 class="font-display mt-3 text-lg font-extrabold text-[#1a1744]">
										{tpl.title}
									</h3>
									<p class="mt-1 text-xs font-semibold leading-relaxed text-[#5a5d82]">
										{tpl.tagline}
									</p>
								</div>
								<span class="mt-4 text-xs font-extrabold text-[#5b4bff]">
									Start with this kit →
								</span>
							</button>
						</form>
					{/each}
				</div>
			</section>
		{/if}
	{/if}
</div>
