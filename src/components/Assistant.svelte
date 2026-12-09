<script lang="ts">
  // The AI helper. How much it may do is the level: off, a tutor that only
  // explains, suggestions you accept or not, or building games outright.
  import { AiError, allows, designGame, isReady, loadSettings, modelName, saveSettings, type AiLevel } from '../lib/ai';
  import { askTutor } from '../lib/ai/tutor';
  import { describeChanges } from '../lib/changes';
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
  let settingsOpen = $state(loadSettings().level !== 'off' && !isReady(loadSettings()));

  const LEVELS: { id: AiLevel; name: string; what: string }[] = [
    { id: 'off', name: 'Off', what: 'No AI anywhere in Cartwright. Nothing is sent.' },
    { id: 'tutor', name: 'Tutor', what: 'Answers questions and gives hints. It never changes your game or writes code for you.' },
    { id: 'suggest', name: 'Suggest', what: 'Also proposes a game or a change. You see what would change and choose whether to take it.' },
    { id: 'build', name: 'Build', what: 'Also makes or changes a whole game straight away. You can undo it.' },
  ];
  function chooseLevel(level: AiLevel) {
    settings.level = level;
    clearAnswers();
    if (level !== 'off' && !isReady(settings)) settingsOpen = true;
  }
  function clearAnswers() {
    error = '';
    result = null;
    proposal = null;
    tutorAnswer = '';
  }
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
  /** At the Suggest level: the design waiting for a yes or no. */
  let proposal = $state<{ project: Project; explanation: string; notes: string[]; changes: string[]; change: boolean } | null>(null);
  let question = $state('');
  let tutorAnswer = $state('');

  /** Runs one request with the clock, cancel button and error handling. */
  async function working(job: (signal: AbortSignal) => Promise<void>) {
    clearAnswers();
    busy = true;
    seconds = 0;
    const clock = setInterval(() => seconds++, 1000);
    controller = new AbortController();
    try {
      await job(controller.signal);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') error = e instanceof AiError ? e.message : `Something went wrong: ${(e as Error).message ?? e}`;
    } finally {
      clearInterval(clock);
      controller = null;
      busy = false;
    }
  }

  function ask() {
    return working(async (signal) => {
      const current = $state.snapshot(project) as Project;
      const change = mode === 'change';
      const answer = await designGame($state.snapshot(settings), { idea, change: change ? current : undefined }, { signal });
      // The model does not write music, title screens or extra screens, so those stay as they were.
      const next = changeDetail(
        { ...answer.project, song: current.song, playSong: current.playSong, title: changeDetail(current, 'standard').title, share: current.share, moreScreens: current.moreScreens },
        current.detail,
      );
      if (settings.level === 'suggest') {
        proposal = { project: next, explanation: answer.explanation, notes: answer.notes, changes: describeChanges(current, next), change };
      } else {
        take(current, next, change);
        result = { explanation: answer.explanation, notes: answer.notes };
      }
    });
  }

  /** Puts a design in place of the current one, keeping the old one for undo. */
  function take(current: Project, next: Project, change: boolean) {
    previous = current;
    project = next;
    addSource(project.share, {
      key: 'ai-design',
      kind: 'ai',
      what: change ? 'Changes to the design, from a description' : 'The first design (sprites, screen and rules), from a description',
      from: `The AI helper, using ${modelName(settings)}, then edited by the designer`,
    });
  }

  function accept() {
    if (!proposal) return;
    const { project: next, explanation, change } = proposal;
    take($state.snapshot(project) as Project, $state.snapshot(next) as Project, change);
    proposal = null;
    result = { explanation, notes: [] };
  }

  function askQuestion() {
    return working(async (signal) => {
      tutorAnswer = await askTutor($state.snapshot(settings), $state.snapshot(project) as Project, question, { signal });
    });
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

<fieldset class="levels">
  <legend>How much should the AI do?</legend>
  {#each LEVELS as l}
    <label class="level" class:on={settings.level === l.id}>
      <input type="radio" name="ai-level" checked={settings.level === l.id} onchange={() => chooseLevel(l.id)} disabled={busy} />
      <span><strong>{l.name}</strong> {l.what}</span>
    </label>
  {/each}
  <p class="muted">The level also decides what the AI may do on the Code, Learn and Share tabs.</p>
</fieldset>

{#if settings.level === 'off'}
  <p class="help">Cartwright works fully without AI. Choose another level if you want help from a model.</p>
{:else if settings.level === 'tutor'}
  <p class="help">
    Ask how to make something, or why your game does what it does. The tutor answers with the steps to take
    in Cartwright, and you make the changes yourself.
  </p>
  <label class="visually-hidden" for="question">Your question</label>
  <textarea
    id="question"
    rows="3"
    bind:value={question}
    placeholder="How do I make the bat speed up each time I grab a coin?"
    disabled={busy}
  ></textarea>
  <div class="row">
    <button type="button" class="primary" onclick={askQuestion} disabled={busy || !ready || !question.trim()}>
      {busy ? 'Thinking…' : 'Ask'}
    </button>
    {@render waiting()}
  </div>
{:else}
  <p class="help">
    Describe a game in your own words and an AI model will set up the sprites, screen and rules.
    {settings.level === 'suggest' ? 'You see what it would change before anything happens.' : 'It is a starting point: everything it makes can be changed in the other tabs.'}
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
      {busy ? 'Thinking…' : settings.level === 'suggest' ? 'Suggest it' : mode === 'new' ? 'Make it' : 'Change it'}
    </button>
    {@render waiting()}
  </div>
{/if}

{#snippet waiting()}
  {#if busy}
    <button type="button" class="quiet" onclick={() => controller?.abort()}>Cancel</button>
    <span class="muted" role="status">{seconds}s. A model running on your own computer can take a couple of minutes.</span>
  {:else if !ready}
    <span class="muted">Choose an AI model below first.</span>
  {/if}
{/snippet}

{#if error}
  <p class="notice error" role="alert">{error}</p>
{/if}

{#if tutorAnswer}
  <div class="notice" role="status">
    <p class="answer">{tutorAnswer}</p>
    <p class="muted">An AI model wrote this. It can be wrong: press Play to check.</p>
  </div>
{/if}

{#if proposal}
  <div class="notice" role="status">
    <strong>{proposal.change ? 'Suggested changes' : 'A suggested new game'}</strong>
    {#if proposal.explanation}<p>{proposal.explanation}</p>{/if}
    {#if proposal.changes.length}
      <p class="muted">Compared with your game now:</p>
      <ul>
        {#each proposal.changes as line}<li>{line}</li>{/each}
      </ul>
    {:else}
      <p class="muted">It would not change anything in your game.</p>
    {/if}
    {#if proposal.notes.length}
      <p class="muted">Cartwright had to adjust a few things the model sent:</p>
      <ul>
        {#each proposal.notes as note}<li>{note}</li>{/each}
      </ul>
    {/if}
    <div class="row">
      <button type="button" class="primary small" onclick={accept} disabled={!proposal.changes.length}>Use it</button>
      <button type="button" class="small" onclick={() => (proposal = null)}>No thanks</button>
    </div>
  </div>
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
    What you ask, and a description of your game, are sent to the service you choose and nowhere else.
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
  .levels {
    margin: 6px 0 14px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .levels legend {
    padding: 0 4px;
    font-size: 14px;
    font-weight: 600;
  }
  .level {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 4px 0;
    font-size: 14px;
  }
  .level span {
    color: var(--text-muted);
  }
  .level strong {
    color: var(--text);
    margin-right: 4px;
  }
  .levels .muted {
    margin: 6px 0 0;
  }
  .answer {
    white-space: pre-wrap;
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
