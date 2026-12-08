<script lang="ts">
  // The Share tab: make one HTML file that plays the game, to email or put
  // on the web. A play page is just the game; a landing page adds a picture,
  // words about the game, how to play, a download and credits.
  import { AiError, isReady, loadSettings } from '../lib/ai';
  import { saveFile } from '../lib/files';
  import type { Project } from '../lib/project';
  import { fileStem, gameName, howToPlay } from '../lib/share';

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

  /** A picture of the game for the landing page: the game itself, past any title screen. */
  async function takePicture(rom: Uint8Array): Promise<string | undefined> {
    try {
      const [{ startHeadless }, { framePicture }] = await Promise.all([import('../lib/headless'), import('../lib/share')]);
      const game = await startHeadless(rom);
      game.runFrames(40);
      if (project.title.enabled) {
        game.hold('fire');
        game.runFrames(5);
        game.releaseAll();
      }
      return framePicture(game.runFrames(60));
    } catch {
      // The page works without it; the screen stays black until Play.
      return undefined;
    }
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
          : share.landingPage({ project: snapshot, rom, player, picture: await takePicture(rom) });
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
