<script lang="ts">
  // The title screen: a picture to draw, the colours, and which settings the
  // menu offers. The menu itself is drawn by Cartwright, one line at a time.
  import ColorPicker from './ColorPicker.svelte';
  import PixelGrid from './PixelGrid.svelte';
  import { cssColor } from '../lib/palette';
  import { emptyRows, geometry, PLAYFIELD_WIDTH, titlePictureHeight, type Project } from '../lib/project';
  import { namePicture, textRows } from '../lib/title';

  interface Props {
    project: Project;
    /** Opens a part of the Help tab. */
    onhelp: (section: string) => void;
  }
  let { project = $bindable(), onhelp }: Props = $props();

  let note = $state('');
  function writeName() {
    const { rows, cut } = namePicture(project.name, project.detail);
    project.title.picture = rows;
    note = cut ? 'The whole name does not fit, so the end was left off. Shorten the name, or draw over it.' : '';
  }

  // What the bottom of the screen shows first. Only for looking at.
  const menuPreview = textRows('START') ?? [];
  const gap = [Array<boolean>(PLAYFIELD_WIDTH).fill(false)];

  const pictureRows = $derived(titlePictureHeight(project.detail));
  const cellHeight = $derived(geometry(project.detail).unit === 8 ? 28 : 10);
  const moves = $derived(project.enemy.enabled && project.enemy.behavior !== 'still');
  const sounds = $derived(project.rules.some((r) => r.then.some((a) => a.type === 'sound')));
</script>

<label class="check">
  <input type="checkbox" bind:checked={project.title.enabled} />
  Show a title screen before the game
</label>

{#if project.title.enabled}
  <p class="help">
    The game starts on this screen. The player moves through the menu with the joystick: up and down choose a
    line, left and right change it, and fire starts the game. When the game ends it comes back here, with the
    score still showing.
  </p>

  <div class="scroll-x">
    <div class="stack">
      <PixelGrid
        bind:rows={project.title.picture}
        onColor={cssColor(project.title.color)}
        offColor={cssColor(project.title.backgroundColor)}
        cellWidth={14}
        cellHeight={cellHeight}
        label="Title picture"
      />
      <div class="preview" aria-hidden="true">
        <PixelGrid
          rows={[...gap, ...menuPreview]}
          onColor={cssColor(project.title.color)}
          offColor={cssColor(project.title.backgroundColor)}
          cellWidth={14}
          cellHeight={cellHeight}
          label="Menu"
          onpick={() => {}}
        />
      </div>
    </div>
  </div>
  <p class="help">
    Draw in the top {pictureRows} rows. The rows underneath belong to the menu, which shows one line
    at a time.
  </p>
  <div class="controls inline">
    <button type="button" class="small" onclick={writeName}>Write the game's name</button>
    <button type="button" class="small quiet" onclick={() => (project.title.picture = emptyRows(PLAYFIELD_WIDTH, pictureRows))}>Clear</button>
    <ColorPicker bind:value={project.title.color} label="Picture and words" />
    <ColorPicker bind:value={project.title.backgroundColor} label="Background" />
  </div>
  {#if note}<p class="notice">{note}</p>{/if}

  <h3>The menu</h3>
  <p class="help">Start is always there. Tick the settings the player can change.</p>
  <div class="options">
    <label class="check">
      <input type="checkbox" bind:checked={project.title.difficulty} />
      <span>Easy, Medium and Hard <span class="muted">change how fast {project.enemy.name.trim() || 'the second sprite'} moves: Easy one pace slower than you chose, Hard one faster.{moves ? '' : ' It does not move yet, so the menu will leave this out.'}</span></span>
    </label>
    <label class="check">
      <input type="checkbox" bind:checked={project.title.soundSwitch} />
      <span>Sound on and off <span class="muted">switches the rules' sounds off.{sounds ? '' : ' No rule plays a sound yet, so the menu will leave this out.'}</span></span>
    </label>
    <label class="check">
      <input type="checkbox" bind:checked={project.title.musicSwitch} />
      <span>Music on and off <span class="muted">switches the tune off.{project.playSong ? '' : ' The game plays no tune yet (tick "Play the tune" on the Rules tab), so the menu will leave this out.'}</span></span>
    </label>
  </div>
  <p class="help">
    On a real console, Select also moves through the menu and Reset starts the game.
    <button type="button" class="more" onclick={() => onhelp('tabs')}>More about this tab</button>
  </p>
{/if}

<style>
  .scroll-x {
    overflow-x: auto;
    padding-bottom: 4px;
    margin-top: 12px;
  }
  .stack {
    display: inline-flex;
    flex-direction: column;
  }
  .preview {
    opacity: 0.55;
    pointer-events: none;
    margin-top: -1px;
  }
  h3 {
    font-size: 15px;
    margin: 18px 0 0;
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .check {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 14px;
  }
  .check input {
    margin-top: 3px;
  }
  .muted {
    color: var(--text-muted);
    font-size: 13px;
  }
  .help {
    color: var(--text-muted);
    font-size: 13px;
    margin: 6px 0 12px;
  }
  .controls.inline {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 14px;
  }
  .notice {
    margin: 10px 0 0;
    padding: 10px 12px;
    font-size: 13px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .more {
    border: 0;
    background: none;
    padding: 0;
    font-size: inherit;
    color: var(--accent);
    text-decoration: underline;
    cursor: pointer;
  }
</style>
