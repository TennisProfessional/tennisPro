<script>
    import { goto } from '$app/navigation';
    import { page } from '$app/state';
    import { resolve } from '$app/paths';
    import { session } from '$lib/auth.svelte.js';
    import { addVideo, videoLibrary } from '$lib/stores/videos.svelte.js';
    import { clock, getAnalysis, getDemoPlayers, getMatches, getMatchesFor } from '$lib/mock/matches.js';
    import Frame from '$lib/analysis/Frame.svelte';
    import Icon from '$lib/ui/Icon.svelte';
    import PlayerPicker from '$lib/PlayerPicker.svelte';
    import { fly } from 'svelte/transition';

    const isCoach = $derived(session.profile?.role === 'coach');
    const playerId = $derived(page.url.searchParams.get('player') ?? getDemoPlayers()[0]?.id);
    const matches = $derived(isCoach ? getMatchesFor(playerId) : getMatches());
    const filters = ['All', 'Ready', 'Processing'];

    let selectedVideoId = $state(null);
    let selectedVideo = $derived(
        videoLibrary.videos.find(v => v.id === selectedVideoId)
    );
    let selectedMatchId = $state(null);
    let filter = $state('All');
    let query = $state('');
    let confirmRemove = $state(false);

    const shown = $derived(
        matches
            .filter((m) =>
                (filter === 'All' ||
                    (filter === 'Ready' ? m.status === 'ready' : m.status !== 'ready')) &&
                m.title.toLowerCase().includes(query.trim().toLowerCase())
            )
            .toSorted((a, b) => b.date.localeCompare(a.date))
    );
    const selectedMatch = $derived(
        shown.find((m) => m.id === selectedMatchId && m.status === 'failed')
    );
    const readyCount = $derived(matches.filter((m) => m.status === 'ready').length);
    const stats = $derived(
        Object.fromEntries(
            matches.filter((m) => m.status === 'ready').map((m) => [m.id, getAnalysis(m.id).summary])
        )
    );
    const lede = $derived.by(() => {
        if (isCoach && !playerId) {
            return 'Pick a player to see their uploads';
        }
        if (matches.length > 0) {
            return `${matches.length} matches · ${readyCount} ready to review`;
        }
        if (videoLibrary.videos.length > 0) {
            return `${videoLibrary.videos.length} uploads`;
        }
        return 'No matches yet';
    });

    function fmtDate(d) {
        return new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }

    function pickPlayer(ids) {
        const url = new URL(page.url);
        url.searchParams.set('player', ids[0]);
        goto(url, { replaceState: true, noScroll: true });
    }

    function removeVideo() {
        videoLibrary.videos = videoLibrary.videos.filter((v) => v.id !== selectedVideoId);
        selectedVideoId = null;
        confirmRemove = false;
    }

    function selectMatch(m) {
        if (m.status === 'failed') {
            selectedMatchId = m.id;
        }
    }

    function videoUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        addVideo(file);

        console.log("Video added to library:", file.name);
        event.target.value = "";
    }
</script>

<svelte:head>
    <title>Library · TennisPro</title>
</svelte:head>

<div class="head">
    <div>
        <h1 class="page-title">Library</h1>
        <p class="lede">{lede}</p>
    </div>
</div>

{#if isCoach}
    <div class="picker">
        <PlayerPicker selected={[playerId]} onchange={pickPlayer} />
    </div>
{/if}

<div class="bar">
    {#if matches.length > 0}
        <div class="seg" role="group" aria-label="Filter by status">
            {#each filters as f (f)}
                <button type="button" aria-pressed={filter === f} class:on={filter === f} onclick={() => (filter = f)}>{f}</button>
            {/each}
        </div>
        <label class="search">
            <Icon name="search" size={18} />
            <input type="search" placeholder="Search matches" aria-label="Search matches" bind:value={query} />
        </label>
    {/if}
    {#if !isCoach}
        <label class="btn upload-btn">
            <input class="sr-only" type="file" accept=".mp4,video/mp4" onchange={videoUpload}/>
            <Icon name="upload" size={18} />
            Upload match
        </label>
    {/if}
</div>

{#if videoLibrary.videos.length > 0}
    <section class="library-layout" class:has-selection={selectedVideo} aria-labelledby="uploads-h">
        <div>
            <h2 id="uploads-h" class="section">{isCoach ? 'Uploads' : 'Your uploads'}</h2>
            <div class="video-grid">
                {#each videoLibrary.videos as video (video.id)}
                    <button
                        class="video-card"
                        class:selected={selectedVideoId === video.id}
                        aria-pressed={selectedVideoId === video.id}
                        onclick={() => selectedVideoId = video.id}
                    >
                        <video src={video.url} muted preload="metadata"></video>
                        <p>{video.name}</p>
                    </button>
                {/each}
            </div>
        </div>

        {#if selectedVideo}
            <aside class="video-sidebar" transition:fly={{ x: 20, duration: 300 }} aria-label="Video details">
                <button class="close-button" onclick={() => selectedVideoId = null} aria-label="Close details">
                    <Icon name="close" size={18} />
                </button>

                <h2>Video Details</h2>

                <video class="sidebar-video" src={selectedVideo.url} controls><track kind="captions" /></video>

                <h3>{selectedVideo.name}</h3>
                <p>Uploaded: {selectedVideo.uploadedAt.toLocaleDateString()}</p>

                {#if !isCoach}
                    {#if confirmRemove}
                        <p class="remove-question">Remove this video?</p>
                        <div class="remove-row">
                            <button type="button" class="btn btn-outline" onclick={() => (confirmRemove = false)}>Cancel</button>
                            <button type="button" class="btn remove-btn" onclick={removeVideo}>Remove</button>
                        </div>
                    {:else}
                        <button type="button" class="btn btn-outline remove-open" onclick={() => (confirmRemove = true)}>Remove video</button>
                    {/if}
                {/if}
            </aside>
        {/if}
    </section>
{/if}

{#if matches.length > 0}
    {#if videoLibrary.videos.length > 0}
        <h2 class="section">Matches</h2>
    {/if}
    <div class="split" class:has-selection={selectedMatch}>
        <div class="match-grid">
            {#each shown as m (m.id)}
                {@const ready = m.status === 'ready'}
                {@const failed = m.status === 'failed'}
                {#snippet card(m)}
                    <div class="thumb">
                        <Frame overlay={ready} />
                        <span class="dur num">{clock(m.duration)}</span>
                    </div>
                    <div class="body">
                        <h3>{m.title}</h3>
                        <p class="meta">{fmtDate(m.date)}</p>
                        {#if ready}
                            <dl>
                                <div><dt>Rallies</dt><dd class="num">{stats[m.id].rallies}</dd></div>
                                <div><dt>Shots</dt><dd class="num">{stats[m.id].shots}</dd></div>
                                <div><dt>Longest</dt><dd class="num">{stats[m.id].longestRally}</dd></div>
                            </dl>
                        {:else if failed}
                            <span class="tag failed-tag">Couldn't analyze</span>
                        {:else}
                            <div class="state">
                                <span>{m.status === 'queued' ? 'Waiting to start' : 'Analyzing'}</span>
                                <span class="num">{m.status === 'queued' ? '' : `${Math.round((m.progress ?? 0) * 100)}%`}</span>
                            </div>
                            <div class="progress"><span style="width: {(m.progress ?? 0) * 100}%"></span></div>
                        {/if}
                    </div>
                {/snippet}
                {#if ready}
                    <a
                        class="match-card"
                        class:on={selectedMatch?.id === m.id}
                        href={resolve('/analysis') + `?id=${m.id}`}
                    >
                        {@render card(m)}
                    </a>
                {:else if failed}
                    <button
                        class="match-card dim"
                        class:on={selectedMatch?.id === m.id}
                        type="button"
                        onclick={() => selectMatch(m)}
                    >
                        {@render card(m)}
                    </button>
                {:else}
                    <div
                        class="match-card dim"
                        class:on={selectedMatch?.id === m.id}
                    >
                        {@render card(m)}
                    </div>
                {/if}
            {:else}
                <div class="none">
                    <p>{query ? `Nothing matches "${query}".` : 'Nothing here yet.'}</p>
                    <button class="btn btn-quiet" type="button" onclick={() => { query = ''; filter = 'All'; }}>Show all matches</button>
                </div>
            {/each}
        </div>

        {#if selectedMatch}
            <aside class="card fail-panel" aria-label="Why this match failed">
                <div class="panel-head">
                    <h3>{selectedMatch.title}</h3>
                    <button type="button" class="close-button" onclick={() => (selectedMatchId = null)} aria-label="Close details">
                        <Icon name="close" size={18} />
                    </button>
                </div>
                <span class="tag failed-tag">Couldn't analyze</span>
                <p>We couldn't find the court clearly enough to track this match.</p>
                <ul>
                    <li>Film from behind the baseline, as high as you can.</li>
                    <li>Keep the whole court in view for the entire match.</li>
                    <li>Record in landscape with steady framing and good light.</li>
                </ul>
                <div class="actions">
                    <button type="button" class="btn btn-primary">Upload a new video</button>
                    <button type="button" class="btn btn-outline">Delete</button>
                </div>
            </aside>
        {/if}
    </div>
{/if}

<style>
.head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
}

.picker {
    margin-bottom: 18px;
}

.bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 24px;
}

.bar .seg {
    box-sizing: border-box;
    height: 40px;
    align-items: center;
}

.search {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 300px;
    max-width: 100%;
    height: 40px;
    padding: 0 12px;
    border-radius: var(--radius);
    box-sizing: border-box;
    box-shadow: inset 0 0 0 1px var(--line);
    background: var(--white);
    color: var(--muted);
}

.search:focus-within {
    outline: 2px solid var(--court);
}

.search input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    outline: none;
    color: var(--ink);
    font-size: 14px;
}

.upload-btn {
    box-sizing: border-box;
    height: 40px;
    margin-left: auto;
    background: var(--ink);
    color: var(--white);
    font-weight: 700;
}

.upload-btn:focus-within,
.match-card:focus-visible,
.video-card:focus-visible,
.close-button:focus-visible {
    outline: 2px solid var(--court);
    outline-offset: 2px;
}

.section {
    margin-bottom: 12px;
    font-size: 16px;
    font-weight: 500;
    color: var(--ink);
}

.library-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    margin-bottom: 28px;
    color: var(--ink);
    align-items: start;
}

.library-layout.has-selection {
    grid-template-columns: minmax(0, 1fr) 340px;
}

.video-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(clamp(240px, 20vw, 320px), 1fr));
    gap: clamp(16px, 1.9vw, 32px);
}

.video-card {
    padding: 0.5rem;
    border: 2px solid transparent;
    border-radius: var(--radius);
    background: var(--surface);
    cursor: pointer;
    text-align: left;
    font: inherit;
    color: var(--ink);
    transition: border-color 0.2s ease;
}

.video-card:hover {
    border-color: var(--line);
}

.video-card.selected {
    border-color: var(--ink);
}

.video-card video {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: 5px;
    background: var(--ink);
}

.video-card p {
    margin-top: 8px;
    font-size: 14px;
    font-weight: 500;
    overflow-wrap: anywhere;
}

.video-sidebar {
    padding: 1.25rem;
    border-radius: var(--radius);
    background: var(--surface);
}

.video-sidebar h2 {
    font-size: 16px;
    font-weight: 500;
    margin-bottom: 12px;
}

.video-sidebar h3 {
    margin-top: 12px;
    font-size: 15px;
    font-weight: 500;
    overflow-wrap: anywhere;
}

.video-sidebar p {
    margin-top: 4px;
    color: var(--muted);
    font-size: 13px;
}

.remove-open {
    width: 100%;
    margin-top: 16px;
}

.video-sidebar .remove-question {
    margin-top: 16px;
    color: var(--ink);
    font-weight: 500;
}

.remove-row {
    display: flex;
    gap: 8px;
    margin-top: 8px;
}

.remove-row .btn {
    flex: 1;
}

.remove-btn {
    background: #b3261e;
    color: var(--white);
}

.sidebar-video {
    width: 100%;
    border-radius: 5px;
    background: var(--ink);
}

.close-button {
    display: grid;
    place-items: center;
    float: right;
    width: 32px;
    height: 32px;
    border-radius: 5px;
    color: var(--muted);
    cursor: pointer;
}

.close-button:hover {
    background: var(--white);
    color: var(--ink);
}

.split {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: clamp(16px, 1.9vw, 32px);
    align-items: start;
}

.split.has-selection {
    grid-template-columns: minmax(0, 1fr) 340px;
}

.match-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(clamp(280px, 21vw, 360px), 1fr));
    gap: clamp(16px, 1.9vw, 32px);
}

.match-card {
    display: block;
    overflow: hidden;
    padding: 0;
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    font: inherit;
    transition: box-shadow 0.15s;
}

a.match-card,
button.match-card {
    cursor: pointer;
}

a.match-card:hover,
button.match-card:hover {
    box-shadow: inset 0 0 0 1px var(--line), 0 2px 8px rgb(0 0 0 / 0.06);
}

.match-card.on {
    box-shadow: inset 0 0 0 2px var(--ink);
}

.match-card.dim .thumb :global(svg) {
    filter: grayscale(1);
}

.thumb {
    position: relative;
    padding: 8px 8px 0;
}

.thumb :global(.frame) {
    border-radius: 6px;
}

.dur {
    position: absolute;
    right: 16px;
    bottom: 8px;
    padding: 2px 7px;
    border-radius: 6px;
    background: rgb(0 0 0 / 0.6);
    color: var(--white);
    font-size: 12px;
}

.body {
    padding: 12px 16px 16px;
}

.body h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
}

.meta {
    margin-top: 2px;
    color: var(--muted);
    font-size: 13px;
}

dl {
    display: flex;
    justify-content: space-between;
    gap: 22px;
    margin-top: 14px;
}

dt {
    color: var(--muted);
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

dd {
    font-size: 15px;
    font-weight: 600;
}

.state {
    display: flex;
    justify-content: space-between;
    margin-top: 14px;
    color: var(--muted);
    font-size: 13px;
}

.progress {
    height: 6px;
    margin-top: 8px;
    border-radius: 3px;
    background: var(--line);
}

.progress span {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--sage);
}

.failed-tag {
    display: inline-block;
    margin-top: 12px;
    background: #fbe9e7;
    color: #b3261e;
}

.fail-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 18px 20px;
}

.fail-panel .failed-tag {
    align-self: flex-start;
    margin-top: 0;
}

.panel-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
}

.panel-head h3 {
    font-size: 15px;
    font-weight: 500;
}

.fail-panel p,
.fail-panel li {
    color: var(--muted);
    font-size: 14px;
    line-height: 1.5;
}

.fail-panel ul {
    padding-left: 18px;
    list-style: disc;
}

.actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.none {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    color: var(--muted);
}

@media (max-width: 900px) {
    .library-layout.has-selection,
    .split.has-selection {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
