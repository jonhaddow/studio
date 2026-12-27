<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let chosenAvatar = $state('🚀');
	let chosenColor = $state('#5B4BFF');
</script>

<svelte:head>
	<title>Parent Mode · Studio</title>
</svelte:head>

<div class="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
	<div>
		<span
			class="inline-block rounded-full bg-[#eff4ff] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#5b4bff]"
		>
			Parent Mode
		</span>
		<h1 class="font-display mt-2 text-3xl font-extrabold sm:text-4xl">
			Profiles, iPads &amp; Limits
		</h1>
	</div>

	{#if form?.error}
		<p
			role="alert"
			class="rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700"
		>
			{form.error}
		</p>
	{/if}
	{#if form?.notice}
		<p
			role="status"
			class="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800"
		>
			{form.notice}
		</p>
	{/if}

	<!-- Kid profiles & device pairing -->
	<section class="grid gap-6 lg:grid-cols-3">
		<div class="space-y-4 lg:col-span-2">
			<h2 class="font-display text-2xl font-extrabold">Kid Profiles</h2>

			{#if data.kids.length === 0}
				<div class="studio-card p-6 text-sm font-semibold text-[#5a5d82]">
					No kid profiles yet — add one on the right to generate a pairing code for an iPad.
				</div>
			{:else}
				<div class="space-y-4">
					{#each data.kids as k (k.id)}
						{@const kidDevices = data.devices.filter((d) => d.kidId === k.id)}
						{@const kidCodes = data.activeCodes.filter((c) => c.kidId === k.id)}
						{@const usedToday = data.usageByKid[k.id] ?? 0}
						<div class="studio-card space-y-4 p-5">
							<div class="flex flex-wrap items-center justify-between gap-3">
								<div class="flex items-center gap-3">
									<div
										class="grid h-12 w-12 place-items-center rounded-2xl text-2xl text-white"
										style="background-color: {k.color}"
									>
										{k.avatar}
									</div>
									<div>
										<h3 class="font-display text-xl font-extrabold">{k.name}</h3>
										<p class="text-xs font-bold text-[#5a5d82]">
											Used {usedToday} / {k.dailyLimit} prompts today
										</p>
									</div>
								</div>

								<form method="POST" action="?/updateLimit" class="flex items-center gap-2">
									<input type="hidden" name="kidId" value={k.id} />
									<label class="text-xs font-bold text-[#5a5d82]">
										Daily cap
										<input
											name="dailyLimit"
											type="number"
											min="1"
											max="200"
											value={k.dailyLimit}
											class="studio-input ml-1.5 w-20 py-1 text-center text-sm"
										/>
									</label>
									<button type="submit" class="btn-tactile btn-white px-3 py-1.5 text-xs">
										Save
									</button>
								</form>
							</div>

							<!-- Pair a new iPad -->
							<div class="rounded-2xl bg-[#eff4ff] p-4">
								<form method="POST" action="?/pairCode" class="flex flex-wrap items-center gap-2.5">
									<input type="hidden" name="kidId" value={k.id} />
									<input
										name="label"
										type="text"
										placeholder="Device label (e.g. Living Room iPad)"
										class="studio-input flex-1 py-2 text-sm"
									/>
									<button type="submit" class="btn-tactile btn-violet px-4 py-2 text-sm">
										Get 6-digit code
									</button>
								</form>

								{#if kidCodes.length > 0}
									<div class="mt-3 flex flex-wrap gap-3">
										{#each kidCodes as c (c.code)}
											<div
												class="flex items-center gap-3 rounded-xl border-2 border-[#5b4bff] bg-white px-4 py-2"
											>
												<span
													class="font-mono text-2xl font-extrabold tracking-[0.2em] text-[#5b4bff]"
												>
													{c.code}
												</span>
												<span class="text-xs font-bold text-[#5a5d82]">
													{c.label} · 10 min
												</span>
											</div>
										{/each}
									</div>
								{/if}
							</div>

							<!-- Connected devices -->
							{#if kidDevices.length > 0}
								<div class="space-y-2">
									<p class="text-xs font-extrabold uppercase tracking-wider text-[#5a5d82]">
										Connected devices
									</p>
									{#each kidDevices as d (d.id)}
										<div
											class="flex items-center justify-between rounded-xl border border-[#dce7ff] bg-white px-3.5 py-2 text-sm"
										>
											<span class="font-bold">📱 {d.label}</span>
											<form method="POST" action="?/revokeDevice">
												<input type="hidden" name="deviceId" value={d.id} />
												<button type="submit" class="btn-tactile btn-coral px-3 py-1 text-xs">
													Disconnect
												</button>
											</form>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Add new kid profile -->
		<div>
			<h2 class="font-display mb-4 text-2xl font-extrabold">Add Profile</h2>
			<form method="POST" action="?/createKid" class="studio-card space-y-4 p-5">
				<div>
					<label for="kid-name" class="block text-xs font-extrabold uppercase text-[#5a5d82]">
						Display name
					</label>
					<input
						id="kid-name"
						name="name"
						type="text"
						required
						maxlength="40"
						placeholder="e.g. Maker 1"
						class="studio-input mt-1.5 w-full"
					/>
				</div>

				<div>
					<span class="block text-xs font-extrabold uppercase text-[#5a5d82]">Avatar</span>
					<input type="hidden" name="avatar" value={chosenAvatar} />
					<div class="mt-1.5 flex flex-wrap gap-2">
						{#each data.avatars as a (a)}
							<button
								type="button"
								onclick={() => (chosenAvatar = a)}
								class="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border-2 text-xl {chosenAvatar ===
								a
									? 'border-[#5b4bff] bg-[#eff4ff]'
									: 'border-[#dce7ff] bg-white'}"
							>
								{a}
							</button>
						{/each}
					</div>
				</div>

				<div>
					<span class="block text-xs font-extrabold uppercase text-[#5a5d82]">Colour</span>
					<input type="hidden" name="color" value={chosenColor} />
					<div class="mt-1.5 flex flex-wrap gap-2">
						{#each data.colors as c (c)}
							<button
								type="button"
								aria-label="Colour {c}"
								onclick={() => (chosenColor = c)}
								class="h-8 w-8 cursor-pointer rounded-full border-3 {chosenColor === c
									? 'border-[#1a1744] scale-110'
									: 'border-white'}"
								style="background-color: {c}"
							></button>
						{/each}
					</div>
				</div>

				<div>
					<label for="kid-limit" class="block text-xs font-extrabold uppercase text-[#5a5d82]">
						Daily AI prompt limit
					</label>
					<input
						id="kid-limit"
						name="dailyLimit"
						type="number"
						min="1"
						max="200"
						value="30"
						class="studio-input mt-1.5 w-full"
					/>
				</div>

				<button type="submit" class="btn-tactile btn-emerald w-full py-3 text-sm">
					+ Add Kid Profile
				</button>
			</form>
		</div>
	</section>

	<!-- All household creations -->
	<section class="space-y-4">
		<h2 class="font-display text-2xl font-extrabold">All Creations ({data.projects.length})</h2>
		{#if data.projects.length === 0}
			<div class="studio-card p-6 text-sm font-semibold text-[#5a5d82]">Nothing built yet.</div>
		{:else}
			<div class="studio-card divide-y-2 divide-[#eff4ff] overflow-hidden">
				{#each data.projects as item (item.id)}
					<div class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
						<div class="flex items-center gap-3">
							<span class="text-2xl">{item.emoji}</span>
							<div>
								<a
									href="/project/{item.id}"
									class="font-display text-base font-extrabold text-[#1a1744] hover:text-[#5b4bff]"
								>
									{item.title}
								</a>
								<p class="text-xs font-bold text-[#5a5d82]">
									{item.kidAvatar}
									{item.kidName}
									{item.shared ? ' · 🕹️ Shared in Arcade' : ' · Private'}
								</p>
							</div>
						</div>
						<form method="POST" action="?/deleteProject">
							<input type="hidden" name="projectId" value={item.id} />
							<button type="submit" class="btn-tactile btn-white px-3 py-1.5 text-xs text-red-600">
								Delete
							</button>
						</form>
					</div>
				{/each}
			</div>
		{/if}
	</section>
</div>
