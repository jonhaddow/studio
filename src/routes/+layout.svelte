<script lang="ts">
	import './app.css';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let isLogin = $derived(page.url.pathname === '/login');
	let signedIn = $derived(Boolean(data.parent || data.kid));
	let tab = $derived(
		!signedIn || page.url.searchParams.get('tab') === 'arcade' ? 'arcade' : 'workshop'
	);
	let onHome = $derived(page.url.pathname === '/');
	let onParent = $derived(page.url.pathname.startsWith('/parent'));
</script>

<svelte:head>
	<title>Studio</title>
</svelte:head>

{#if isLogin}
	{@render children()}
{:else}
	<div class="flex min-h-screen flex-col">
		<header class="sticky top-0 z-30 border-b-2 border-[#c7d6ff] bg-[#f7faff]/95 backdrop-blur-sm">
			<div
				class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6"
			>
				<a href="/" class="flex items-center gap-2.5 no-underline">
					<span
						class="grid h-10 w-10 place-items-center rounded-xl bg-[#5b4bff] text-xl text-white shadow-[0_3px_0_#3d2ed4]"
					>
						⚡
					</span>
					<span class="font-display text-2xl font-extrabold tracking-tight text-[#1a1744]">
						Studio
					</span>
				</a>

				<nav aria-label="Main" class="flex items-center gap-2">
					{#if signedIn}
						<a
							href="/"
							class="btn-tactile px-4 py-2 text-sm no-underline {onHome && tab === 'workshop'
								? 'btn-violet'
								: 'btn-white'}"
						>
							<span>🛠️</span>
							<span>Workshop</span>
						</a>
					{/if}
					<a
						href={signedIn ? '/?tab=arcade' : '/'}
						class="btn-tactile px-4 py-2 text-sm no-underline {onHome && tab === 'arcade'
							? 'btn-emerald'
							: 'btn-white'}"
					>
						<span>🕹️</span>
						<span>Arcade</span>
					</a>
					{#if data.parent}
						<a
							href="/parent"
							class="btn-tactile px-4 py-2 text-sm no-underline {onParent
								? 'btn-violet'
								: 'btn-white'}"
						>
							<span>🔐</span>
							<span>Parents</span>
						</a>
					{/if}
				</nav>

				<div class="flex items-center gap-2.5">
					{#if signedIn}
						{#if data.kid}
							<div
								class="flex items-center gap-2 rounded-full border-2 border-[#c7d6ff] bg-white px-3 py-1 text-sm font-bold"
							>
								<span class="text-lg">{data.kid.avatar}</span>
								<span>{data.kid.name}</span>
							</div>
						{:else if data.parent}
							<div
								class="hidden items-center gap-2 rounded-full border-2 border-[#c7d6ff] bg-white px-3 py-1 text-sm font-bold sm:flex"
							>
								<span>👋</span>
								<span>{data.parent.name}</span>
							</div>
						{/if}
						<form method="POST" action="/logout">
							<button type="submit" class="btn-tactile btn-white px-3 py-1.5 text-xs">
								Sign out
							</button>
						</form>
					{:else}
						<a href="/login" class="btn-tactile btn-white px-3.5 py-1.5 text-xs no-underline">
							Sign in
						</a>
					{/if}
				</div>
			</div>
		</header>

		<main class="flex-1">
			{@render children()}
		</main>
	</div>
{/if}
