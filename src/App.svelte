<script lang="ts">
  import ColorPicker from './components/ColorPicker.svelte';
  import PixelGrid from './components/PixelGrid.svelte';
  import Tv from './components/Tv.svelte';
  import { generate } from './lib/codegen';
  import { compileInWorker } from './lib/compiler';
  import { cssColor } from './lib/palette';
  import { emptyRows, PLAYFIELD_HEIGHT, PLAYFIELD_WIDTH, SPRITE_MAX_HEIGHT, SPRITE_WIDTH } from './lib/project';
  import { loadProject, normalize, saveProject } from './lib/storage';
  import { untrack } from 'svelte';

  let project = $state(loadProject());
  let tv: Tv;

  type Status =
    | { kind: 'idle' }
    | { kind: 'building' }
    | { kind: 'running'; used: number; free: number }
    | { kind: 'error'; message: string; details: string[] };
  let status = $state<Status>({ kind: 'idle' });
  let lastRom: Uint8Array | null = $state(null);
  let autoUpdate = $state(true);
  let hasPlayed = $state(false);

  const code = $derived(generate(project).source);

  // Remember the project, and rebuild the running game shortly after each change.
  let rebuildTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    const snapshot = $state.snapshot(project);
    saveProject(snapshot);
    // Only edits to the project should trigger this, not Play itself.
    if (untrack(() => hasPlayed && autoUpdate)) {
      clearTimeout(rebuildTimer);
      rebuildTimer = setTimeout(() => void play(), 500);
    }
  });

  async function play() {
    status = { kind: 'building' };
    const result = await compileInWorker(generate($state.snapshot(project)).source);
    if (!result.ok) {
      status = { kind: 'error', message: result.message, details: result.errors };
      return;
    }
    lastRom = result.rom;
    try {
      await tv.play(result.rom);
      hasPlayed = true;
      status = { kind: 'running', used: result.romBytesUsed, free: result.romBytesFree };
    } catch (e) {
      status = { kind: 'error', message: String((e as Error).message ?? e), details: [] };
    }
  }

  function download() {
    if (!lastRom) return;
    const blob = new Blob([lastRom as BlobPart], { type: 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (project.name.trim() || 'game').replace(/[^\w.-]+/g, '-') + '.bin';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function startOver() {
    if (confirm('Replace your project with the starter example? This cannot be undone.')) {
      project = normalize(null);
    }
  }

  function clearSprite() {
    project.player.sprite.rows = emptyRows(SPRITE_WIDTH, SPRITE_MAX_HEIGHT);
  }

  function clearScreen() {
    project.playfield = emptyRows(PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  }

  function addBorder() {
    project.playfield = project.playfield.map((row, r) =>
      row.map((on, c) => on || r === 0 || r === PLAYFIELD_HEIGHT - 1 || c === 0 || c === PLAYFIELD_WIDTH - 1),
    );
  }

  const ROM_SIZE = 4096;
</script>

<header class="topbar">
  <div class="brand">
    <span class="logo" aria-hidden="true"></span>
    <span class="name">Cartwright</span>
  </div>
  <label class="project-name">
    <span class="visually-hidden">Game name</span>
    <input bind:value={project.name} maxlength="40" />
  </label>
  <div class="actions">
    <button type="button" class="primary" onclick={play} disabled={status.kind === 'building'}>
      {status.kind === 'building' ? 'Building…' : hasPlayed ? 'Restart' : 'Play'}
    </button>
    <button type="button" onclick={download} disabled={!lastRom} title="Save the cartridge file (.bin) for Stella or a real console">
      Download ROM
    </button>
    <button type="button" class="quiet" onclick={startOver}>Start over</button>
  </div>
</header>

<main class="layout">
  <section class="editors">
    <div class="panel">
      <div class="panel-head">
        <h2>Player</h2>
        <button type="button" class="quiet small" onclick={clearSprite}>Clear</button>
      </div>
      <p class="help">8 pixels wide, up to 16 tall, one colour. Click or drag to draw.</p>
      <div class="sprite-row">
        <PixelGrid
          bind:rows={project.player.sprite.rows}
          onColor={cssColor(project.player.sprite.color)}
          offColor={cssColor(project.backgroundColor)}
          cellWidth={22}
          cellHeight={22 * 1.25}
          label="Player sprite"
        />
        <div class="controls">
          <ColorPicker bind:value={project.player.sprite.color} label="Colour" />
          <label class="field">
            <span>Speed</span>
            <input type="range" min="1" max="4" step="1" bind:value={project.player.speed} />
            <output>{project.player.speed}</output>
          </label>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h2>Screen</h2>
        <div class="row-buttons">
          <button type="button" class="quiet small" onclick={addBorder}>Add border</button>
          <button type="button" class="quiet small" onclick={clearScreen}>Clear</button>
        </div>
      </div>
      <p class="help">The background picture: 32 blocks across, 11 down. Blocks are tall because the 2600 draws them that way.</p>
      <div class="scroll-x">
        <PixelGrid
          bind:rows={project.playfield}
          onColor={cssColor(project.playfieldColor)}
          offColor={cssColor(project.backgroundColor)}
          cellWidth={14}
          cellHeight={28}
          label="Screen playfield"
        />
      </div>
      <div class="controls inline">
        <ColorPicker bind:value={project.playfieldColor} label="Walls" />
        <ColorPicker bind:value={project.backgroundColor} label="Background" />
        <label class="check">
          <input type="checkbox" bind:checked={project.solidWalls} />
          Walls are solid
        </label>
      </div>
    </div>
  </section>

  <section class="play">
    <Tv bind:this={tv} />
    <div class="status" role="status">
      {#if status.kind === 'building'}
        Building your cartridge…
      {:else if status.kind === 'running'}
        <span>Running. Arrow keys move the player.</span>
      {:else if status.kind === 'error'}
        <strong class="error">{status.message}</strong>
        {#if status.details.length}
          <pre class="error-details">{status.details.slice(0, 8).join('\n')}</pre>
        {/if}
      {:else}
        Nothing built yet.
      {/if}
    </div>

    <label class="check">
      <input type="checkbox" bind:checked={autoUpdate} />
      Update the game as I edit
    </label>

    {#if status.kind === 'running'}
      {@const pct = Math.round((status.used / ROM_SIZE) * 100)}
      <div class="meter">
        <div class="meter-label">
          <span>Cartridge space</span>
          <span>{status.used.toLocaleString()} of {ROM_SIZE.toLocaleString()} bytes ({pct}%)</span>
        </div>
        <div class="bar" role="meter" aria-valuemin="0" aria-valuemax={ROM_SIZE} aria-valuenow={status.used} aria-label="Cartridge space used">
          <div class="fill" style:width="{pct}%"></div>
        </div>
      </div>
    {/if}

    <details class="code">
      <summary>See the code Cartwright wrote</summary>
      <p class="help">This is batari Basic, a simple language for the 2600. Cartwright writes it for you from what you draw. Reading it is a good way to learn.</p>
      <pre>{code}</pre>
    </details>
  </section>
</main>

<style>
  .topbar {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    padding: 12px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 700;
    font-size: 18px;
    letter-spacing: 0.02em;
  }
  .logo {
    width: 22px;
    height: 22px;
    border-radius: 4px;
    background: linear-gradient(180deg, #c2410c 0 25%, #ea580c 25% 50%, #f59e0b 50% 75%, #facc15 75%);
  }
  .project-name input {
    font-size: 15px;
    padding: 6px 10px;
    min-width: 0;
    width: 220px;
  }
  .actions {
    display: flex;
    gap: 8px;
    margin-left: auto;
    flex-wrap: wrap;
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(320px, 520px);
    gap: 20px;
    padding: 20px;
    align-items: start;
  }
  @media (max-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      padding: 16px;
    }
    .play {
      order: -1;
    }
  }
  .editors {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }
  .panel {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 16px;
    min-width: 0;
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  h2 {
    font-size: 16px;
    margin: 0;
  }
  .help {
    color: var(--text-muted);
    font-size: 13px;
    margin: 6px 0 12px;
  }
  .sprite-row {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .controls.inline {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: flex-start;
    margin-top: 12px;
  }
  .field {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    padding-top: 4px;
  }
  .row-buttons {
    display: flex;
    gap: 6px;
  }
  .scroll-x {
    overflow-x: auto;
    padding-bottom: 4px;
  }
  .play {
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: sticky;
    top: 16px;
    min-width: 0;
  }
  @media (max-width: 960px) {
    .play {
      position: static;
    }
  }
  .status {
    font-size: 14px;
    min-height: 20px;
  }
  .error {
    color: var(--danger);
  }
  .error-details {
    font-size: 12px;
    white-space: pre-wrap;
    color: var(--text-muted);
  }
  .meter-label {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: var(--text-muted);
    margin-bottom: 4px;
  }
  .bar {
    height: 8px;
    background: var(--surface-2);
    border-radius: 4px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--accent);
  }
  .code summary {
    cursor: pointer;
    font-size: 14px;
  }
  .code pre {
    max-height: 360px;
    overflow: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px;
    font-size: 12px;
    line-height: 1.45;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
</style>
