<script lang="ts">
  // The Share tab: make one HTML file that plays the game, to email or put
  // on the web. A play page is just the game; a landing page adds a picture,
  // words about the game, how to play, a download and credits.
  import { onMount } from 'svelte';
  import { AiError, isReady, loadSettings } from '../lib/ai';
  import { chooseFile, saveFile } from '../lib/files';
  import type { HeroKind, Project } from '../lib/project';
  import { fileStem, gameName, howToPlay, type Hero } from '../lib/share';

  interface Props {
    project: Project;
    /** Builds the game and returns its cartridge, or null if it does not build. */
    buildMine: () => Promise<Uint8Array | null>;
  }
  let { project = $bindable(), buildMine }: Props = $props();

  let busy = $state<'' | 'play' | 'landing' | 'draft'>('');
  let note = $state('');
  let error = $state('');
  const aiReady = isReady(loadSettings());
  const steps = $derived(howToPlay(project));

  // ---- The picture at the top of the landing page ----
  const KINDS: { kind: HeroKind; label: string }[] = [
    { kind: 'still', label: 'A moment from the game' },
    { kind: 'gif', label: 'Moving picture (GIF)' },
    { kind: 'slideshow', label: 'Slideshow' },
    { kind: 'upload', label: 'Your own picture' },
  ];
  /** Pictures taken from the game, as data URLs. */
  let pictures = $state<{ moments: string[]; gif: string } | null>(null);
  let taking = $state(false);
  let pictureNote = $state('');

  async function takePictures(rom?: Uint8Array | null) {
    taking = true;
    pictureNote = '';
    try {
      rom ??= await buildMine();
      if (!rom) {
        pictureNote = 'The game does not build yet, so there is nothing to take pictures of.';
        return;
      }
      const hero = await import('../lib/hero');
      const capture = await hero.captureGame(rom, project.title.enabled);
      pictures = { moments: capture.moments.map(hero.stillPicture), gif: hero.gifPicture(capture.clip) };
    } catch (e) {
      pictureNote = `The pictures could not be taken: ${(e as Error).message ?? e}`;
    } finally {
      taking = false;
    }
  }
  onMount(() => void takePictures());

  async function upload() {
    const file = await chooseFile('image/*');
    if (!file) return;
    try {
      const { readUpload } = await import('../lib/hero');
      project.share.hero.upload = await readUpload(file);
      project.share.hero.kind = 'upload';
    } catch (e) {
      pictureNote = (e as Error).message;
    }
  }

  /** The chosen picture, ready for the page. */
  function heroForPage(): Hero | undefined {
    const choice = project.share.hero;
    const kenBurns = choice.kind !== 'gif' && choice.kenBurns;
    if (choice.kind === 'upload' && choice.upload) return { pictures: [choice.upload], kenBurns, pixelated: false };
    if (!pictures) return undefined;
    const still = pictures.moments[choice.moment] ?? pictures.moments[0];
    if (choice.kind === 'gif') return { pictures: [pictures.gif], kenBurns: false, pixelated: true };
    if (choice.kind === 'slideshow') return { pictures: pictures.moments, kenBurns, pixelated: true };
    return still ? { pictures: [still], kenBurns, pixelated: true } : undefined;
  }

  async function save(kind: 'play' | 'landing') {
    busy = kind;
    note = '';
    error = '';
    try {
      const rom = await buildMine();
      if (!rom) {
        error = 'The game does not build yet. Press Play to see what is wrong, then try again.';
        return;
      }
      const [{ default: player }, share] = await Promise.all([import('../generated/player.js?raw'), import('../lib/share')]);
      const snapshot = $state.snapshot(project) as Project;
      const html =
        kind === 'play'
          ? share.playPage({ project: snapshot, rom, player })
          : share.landingPage({ project: snapshot, rom, player, hero: (await takePictures(rom), heroForPage()) });
      const name = `${fileStem(snapshot)}${kind === 'play' ? '-play' : ''}.html`;
      if (await saveFile(name, html, { description: 'Web page', extensions: ['html'] })) {
        note = `Saved ${name} (${Math.round(html.length / 1024)} KB). Open it in any web browser to play.`;
      }
    } catch (e) {
      error = `The page could not be made: ${(e as Error).message ?? e}`;
    } finally {
      busy = '';
    }
  }

  async function draft() {
    busy = 'draft';
    error = '';
    try {
      const { draftBlurb } = await import('../lib/ai/blurb');
      const blurb = await draftBlurb(loadSettings(), { name: gameName(project), facts: steps });
      if (blurb.tagline) project.share.tagline = blurb.tagline;
      if (blurb.description) project.share.description = blurb.description;
    } catch (e) {
      error = e instanceof AiError ? e.message : `Something went wrong: ${(e as Error).message ?? e}`;
    } finally {
      busy = '';
    }
  }
</script>

<p class="help">
  Make one web page file with your game inside it. It plays in any web browser with nothing to install, so you
  can email it, copy it to a USB stick, or put it on a website such as GitHub Pages or itch.io.
</p>

<div class="choices">
  <section>
    <h3>Play page</h3>
    <p class="help">Just the game screen, the console switches and the keys. The smallest way to send a game.</p>
    <button type="button" onclick={() => save('play')} disabled={busy !== ''}>
      {busy === 'play' ? 'Making the page…' : 'Save play page'}
    </button>
  </section>
  <section>
    <h3>Landing page</h3>
    <p class="help">
      A page about the game: a picture from it, Play in the browser, a download of the cartridge for Stella or a
      real console, what you write below, how to play, and credits.
    </p>
    <button type="button" class="primary" onclick={() => save('landing')} disabled={busy !== ''}>
      {busy === 'landing' ? 'Making the page…' : 'Save landing page'}
    </button>
  </section>
</div>
{#if note}<p class="notice">{note}</p>{/if}
{#if error}<p class="notice error" role="alert">{error}</p>{/if}

<h3>Picture at the top of the landing page</h3>
<div class="kinds" role="radiogroup" aria-label="Kind of picture">
  {#each KINDS as k}
    <label class="check"><input type="radio" bind:group={project.share.hero.kind} value={k.kind} /> {k.label}</label>
  {/each}
</div>
{#if project.share.hero.kind === 'upload'}
  <div class="pictures">
    {#if project.share.hero.upload}<img class="shot chosen photo" src={project.share.hero.upload} alt="What you chose for the top of the page" />{/if}
  </div>
  <div class="row">
    <button type="button" class="small" onclick={upload}>{project.share.hero.upload ? 'Choose a different picture' : 'Choose a picture'}</button>
    {#if project.share.hero.upload}<button type="button" class="small quiet" onclick={() => (project.share.hero.upload = '')}>Remove it</button>{/if}
    <span class="muted">A box painting, a title card, a photo of the cartridge. Big pictures are shrunk to 1280 dots wide.</span>
  </div>
{:else if taking && !pictures}
  <p class="help">Playing the game to take pictures…</p>
{:else if pictures}
  <div class="pictures">
    {#if project.share.hero.kind === 'still'}
      {#each pictures.moments as src, i}
        <button type="button" class="pick" class:chosen={project.share.hero.moment === i} onclick={() => (project.share.hero.moment = i)} aria-label={`Moment ${i + 1}`} aria-pressed={project.share.hero.moment === i}>
          <img class="shot" {src} alt="" />
        </button>
      {/each}
    {:else if project.share.hero.kind === 'gif'}
      <img class="shot chosen big" src={pictures.gif} alt="Three seconds of play" />
    {:else}
      {#each pictures.moments as src}<img class="shot small-shot" {src} alt="" />{/each}
    {/if}
  </div>
  <div class="row">
    <button type="button" class="small quiet" onclick={() => takePictures()} disabled={taking}>{taking ? 'Taking pictures…' : 'Take the pictures again'}</button>
    <span class="muted">Taken by playing your game with the joystick going round in a square. Saving the page takes them again from the latest version.</span>
  </div>
{/if}
{#if project.share.hero.kind !== 'gif'}
  <label class="check"><input type="checkbox" bind:checked={project.share.hero.kenBurns} /> Slow pan and zoom (the Ken Burns effect)</label>
{/if}
{#if pictureNote}<p class="notice">{pictureNote}</p>{/if}

<h3>Words for the landing page</h3>
<div class="fields">
  <label>
    <span>Made by</span>
    <input bind:value={project.share.author} maxlength="80" placeholder="Your name, as it should appear" />
  </label>
  <label>
    <span>Tagline</span>
    <input bind:value={project.share.tagline} maxlength="120" placeholder="One line that makes someone want to play" />
  </label>
  <label>
    <span>About the game</span>
    <textarea bind:value={project.share.description} rows="5" maxlength="4000" placeholder="A paragraph or two. Leave a blank line between paragraphs."></textarea>
  </label>
  <div class="draft">
    <button type="button" class="small" onclick={draft} disabled={!aiReady || busy !== ''}>
      {busy === 'draft' ? 'Writing…' : 'Draft the tagline and words with AI'}
    </button>
    <span class="muted">
      {aiReady
        ? 'Optional. Sends the name and the how-to-play lines below to the service chosen on the AI helper tab, and replaces both boxes.'
        : 'Optional. Choose a model on the AI helper tab to use this.'}
    </span>
  </div>
  <label>
    <span>Credits</span>
    <textarea bind:value={project.share.credits} rows="3" maxlength="2000" placeholder="One per line: who helped, where ideas or pictures came from"></textarea>
  </label>
</div>
<p class="help">
  If any picture, tune or idea came from someone else's game, say so in the credits. Sharing parts of a
  published game may need its owner's permission; that is your decision to make.
</p>

<h3>How to play</h3>
<p class="help">Written from your design, so it always matches the game. It goes on the landing page as it is.</p>
<ul class="steps">
  {#each steps as line}<li>{line}</li>{/each}
</ul>

<style>
  .kinds,
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin: 6px 0 10px;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
  }
  .pictures {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .pick {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .shot {
    display: block;
    width: 160px;
    aspect-ratio: 320 / 212;
    image-rendering: pixelated;
    border: 2px solid var(--border);
    border-radius: 6px;
    background: #000;
  }
  .shot.photo {
    width: auto;
    max-width: 320px;
    max-height: 200px;
    aspect-ratio: auto;
    image-rendering: auto;
  }
  .shot.big {
    width: 320px;
  }
  .small-shot {
    width: 110px;
  }
  .chosen,
  .pick.chosen .shot {
    border-color: var(--accent);
  }
  h3 {
    font-size: 15px;
    margin: 20px 0 4px;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 14px;
  }
  .choices section {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 4px 14px 14px;
  }
  .help {
    color: var(--text-muted);
    font-size: 13px;
    margin: 6px 0 12px;
  }
  .fields {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 640px;
  }
  .fields label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }
  .fields input,
  .fields textarea {
    font: inherit;
    font-size: 14px;
    background: var(--surface-2);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 6px 8px;
  }
  .draft {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .muted {
    color: var(--text-muted);
    font-size: 12px;
  }
  .steps {
    font-size: 14px;
    margin: 0;
    padding-left: 20px;
  }
  .notice {
    margin: 12px 0 0;
    padding: 10px 12px;
    font-size: 13px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .notice.error {
    border-color: var(--danger, #c44);
  }
</style>
