<script lang="ts">
  // The AI helper: describe a game in words, get a project you can then edit.
  import { AiError, designGame, isReady, loadSettings, modelName, saveSettings } from '../lib/ai';
  import { forgetKeys, keyPlace, setRemember, type KeyPlace } from '../lib/ai/secrets';
  import { ANTHROPIC_MODELS } from '../lib/ai/models';
  import { OPENAI_PRESETS, listModels } from '../lib/ai/openai-compatible';
  import { addSource, changeDetail, type Project } from '../lib/project';

  interface Props {
    project: Project;
  }
  let { project = $bindable() }: Props = $props();

  let settings = $state(loadSettings());
  $effect(() => saveSettings($state.snapshot(settings)));
  const ready = $derived(isReady(settings));
  // Open the settings the first time; after that it only moves when the person moves it
  // (it must not snap shut while they are still typing a key).
  let settingsOpen = $state(!isReady(loadSettings()));
  let place = $state<KeyPlace>(keyPlace());
  function toggleRemember(on: boolean) {
    setRemember(on);
    place = keyPlace();
  }
  async function forget() {
    await forgetKeys();
    settings.anthropicKey = '';
    settings.openaiKey = '';
  }

  let idea = $state('');
  let mode = $state<'new' | 'change'>('new');
  let busy = $state(false);
  let seconds = $state(0);
  let error = $state('');
  let result = $state<{ explanation: string; notes: string[] } | null>(null);
  let previous = $state<Project | null>(null);
  let controller: AbortController | null = null;

  async function ask() {
    error = '';
    result = null;
    busy = true;
    seconds = 0;
    const clock = setInterval(() => seconds++, 1000);
    controller = new AbortController();
    try {
      const current = $state.snapshot(project) as Project;
      const answer = await designGame(
        $state.snapshot(settings),
        { idea, change: mode === 'change' ? current : undefined },
        { signal: controller.signal },
      );
      previous = current;
      // The model does not write music, so the tune stays as it was.
      project = changeDetail(
        { ...answer.project, song: current.song, playSong: current.playSong, title: changeDetail(current, 'standard').title, share: current.share, moreScreens: current.moreScreens },
        current.detail,
      );
      addSource(project.share, {
        key: 'ai-design',
        kind: 'ai',
        what: mode === 'change' ? 'Changes to the design, from a description' : 'The first design (sprites, screen and rules), from a description',
        from: `The AI helper, using ${modelName(settings)}, then edited by the designer`,
      });
      result = { explanation: answer.explanation, notes: answer.notes };
    } catch (e) {
      error = e instanceof AiError ? e.message : `Something went wrong: ${(e as Error).message ?? e}`;
    } finally {
      clearInterval(clock);
      controller = null;
      busy = false;
    }
  }

  function undo() {
    if (!previous) return;
    project = previous;
    previous = null;
    result = null;
  }

  // ---- Settings ----
  let models = $state<string[]>([]);
  let modelsNote = $state('');
  async function findModels() {
    modelsNote = 'Looking…';
    try {
      models = await listModels(settings.openaiBaseUrl, settings.openaiKey);
      modelsNote = models.length ? `Found ${models.length}.` : 'The server listed no models.';
      if (models.length && !settings.openaiModel) settings.openaiModel = models[0];
    } catch (e) {
      models = [];
      modelsNote = e instanceof AiError ? e.message : 'Could not get the list.';
    }
  }
  const preset = $derived(OPENAI_PRESETS.find((p) => p.baseUrl === settings.openaiBaseUrl));
</script>

<p class="help">
  Describe a game in your own words and an AI model will set up the sprites, screen and rules for you.
  It is a starting point: everything it makes can be changed in the other tabs.
</p>

<label class="visually-hidden" for="idea">Your idea</label>
<textarea
  id="idea"
  rows="4"
  bind:value={idea}
  placeholder="A treasure hunt in a cave. I collect gold coins for 25 points each while a bat flies back and forth."
  disabled={busy}
></textarea>

<div class="row">
  <label class="check"><input type="radio" bind:group={mode} value="new" disabled={busy} /> Make a new game</label>
  <label class="check"><input type="radio" bind:group={mode} value="change" disabled={busy} /> Change my current game</label>
</div>

<div class="row">
  <button type="button" class="primary" onclick={ask} disabled={busy || !ready || !idea.trim()}>
    {busy ? 'Thinking…' : mode === 'new' ? 'Make it' : 'Change it'}
  </button>
  {#if busy}
    <button type="button" class="quiet" onclick={() => controller?.abort()}>Cancel</button>
    <span class="muted" role="status">{seconds}s. A model running on your own computer can take a couple of minutes.</span>
  {:else if !ready}
    <span class="muted">Choose an AI model below first.</span>
  {/if}
</div>

{#if error}
  <p class="notice error" role="alert">{error}</p>
{/if}

{#if result}
  <div class="notice" role="status">
    <strong>Done. Press Play to try it.</strong>
    {#if result.explanation}<p>{result.explanation}</p>{/if}
    {#if result.notes.length}
      <p class="muted">Cartwright adjusted a few things:</p>
      <ul>
        {#each result.notes as note}<li>{note}</li>{/each}
      </ul>
    {/if}
    {#if previous}
      <button type="button" class="small" onclick={undo}>Undo, bring back my previous game</button>
    {/if}
  </div>
{/if}

<details class="settings" bind:open={settingsOpen}>
  <summary>AI model settings</summary>

  <div class="row">
    <label class="check"><input type="radio" bind:group={settings.provider} value="anthropic" /> Claude (Anthropic)</label>
    <label class="check"><input type="radio" bind:group={settings.provider} value="openai" /> Another model, including ones on this computer</label>
  </div>

  {#if settings.provider === 'anthropic'}
    <label class="field">
      <span>API key</span>
      <input type="password" autocomplete="off" bind:value={settings.anthropicKey} placeholder="sk-ant-…" />
    </label>
    <label class="field">
      <span>Model</span>
      <input list="anthropic-models" bind:value={settings.anthropicModel} />
      <datalist id="anthropic-models">
        {#each ANTHROPIC_MODELS as m}<option value={m}></option>{/each}
      </datalist>
    </label>
    <p class="muted">
      You need your own key from the <a href="https://console.anthropic.com/" target="_blank" rel="noreferrer">Anthropic Console</a>.
      Each request is billed to that key. A Claude subscription cannot be used here.
    </p>
  {:else}
    <label class="field">
      <span>Service</span>
      <select
        value={preset?.baseUrl ?? ''}
        onchange={(e) => {
          const url = (e.currentTarget as HTMLSelectElement).value;
          if (url) settings.openaiBaseUrl = url;
          models = [];
          modelsNote = '';
        }}
      >
        {#each OPENAI_PRESETS as p}<option value={p.baseUrl}>{p.label}</option>{/each}
        <option value="">Other</option>
      </select>
    </label>
    <label class="field">
      <span>Address</span>
      <input bind:value={settings.openaiBaseUrl} placeholder="http://localhost:11434/v1" />
    </label>
    <label class="field">
      <span>API key</span>
      <input type="password" autocomplete="off" bind:value={settings.openaiKey} placeholder={preset && !preset.needsKey ? 'Not needed' : ''} />
    </label>
    <label class="field">
      <span>Model</span>
      <input list="openai-models" bind:value={settings.openaiModel} />
      <datalist id="openai-models">
        {#each models as m}<option value={m}></option>{/each}
      </datalist>
      <button type="button" class="small" onclick={findModels}>Find models</button>
    </label>
    {#if modelsNote}<p class="muted">{modelsNote}</p>{/if}
    <p class="muted">
      Works with any service that speaks the OpenAI chat format. Small models may draw rough sprites or miss parts of your idea.
    </p>
  {/if}

  <div class="keys">
    {#if place === 'keychain'}
      <p class="muted">Keys are kept in this computer's keychain, not in Cartwright's files, and are sent only to the service they belong to.</p>
    {:else}
      <label class="check">
        <input type="checkbox" checked={place === 'browser'} onchange={(e) => toggleRemember((e.currentTarget as HTMLInputElement).checked)} />
        Remember the key on this computer
      </label>
      <p class="muted">
        {#if place === 'tab'}
          The key is kept in this tab only and forgotten when you close it. Safest on a shared or school computer.
        {:else}
          The key stays in this browser until you forget it. Anyone who uses this browser, and any browser
          extension you have allowed to read pages, could find it. Use a key with a spending limit, or the
          desktop app, which keeps keys in the computer's keychain.
        {/if}
      </p>
    {/if}
    <button type="button" class="quiet small" onclick={forget}>Forget my keys</button>
  </div>

  <p class="muted">
    Your idea, and your game when you ask for a change, are sent to the service you choose and nowhere else.
    Keys are kept only in this browser.
  </p>
</details>

<style>
  .help,
  .muted {
    color: var(--text-muted);
    font-size: 13px;
  }
  .help {
    margin: 6px 0 12px;
  }
  textarea {
    width: 100%;
    font: inherit;
    padding: 10px;
    color: var(--text);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    resize: vertical;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin-top: 10px;
  }
  .check {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
  }
  .notice {
    margin: 12px 0 0;
    padding: 10px 12px;
    font-size: 14px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .notice p {
    margin: 6px 0;
  }
  .notice ul {
    margin: 4px 0 8px;
    padding-left: 20px;
    font-size: 13px;
  }
  .error {
    color: var(--danger);
  }
  .settings {
    margin-top: 18px;
    border-top: 1px solid var(--border);
    padding-top: 12px;
  }
  .settings summary {
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
  }
  .field {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    margin-top: 10px;
  }
  .field > span {
    width: 64px;
  }
  .field input,
  .field select {
    flex: 1 1 200px;
    min-width: 0;
    max-width: 360px;
    padding: 6px 10px;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .keys {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
  }
</style>
