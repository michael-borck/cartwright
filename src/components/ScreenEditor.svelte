<script lang="ts">
  // Paints the playfield and places the sprites' starting positions on it.
  // The sprites are drawn on top at their true size, so what you see here is
  // where they will be when the game starts.
  import PixelGrid from './PixelGrid.svelte';
  import { cellForPosition, positionForCell, spriteHeight, X_MAX, yMaxFor } from '../lib/codegen';
  import { cssColor } from '../lib/palette';
  import { geometry, GOAL_HEIGHT, SPRITE_WIDTH, usesGoal, type Project } from '../lib/project';

  interface Props {
    project: Project;
    /** Which screen to paint: 0 is the first, where the sprites and goal start. */
    screen?: number;
  }
  let { project = $bindable(), screen = 0 }: Props = $props();

  type Tool = 'paint' | 'player' | 'enemy' | 'goal';
  let tool = $state<Tool>('paint');

  const CELL_W = 14;
  // A fine row is half as tall as a standard one, so its cells are too.
  const unit = $derived(geometry(project.detail).unit);
  const CELL_H = $derived(unit === 8 ? 28 : 10);
  // Cells are separated by a 1px line, and the grid has a 1px border.
  const pitchX = CELL_W + 1;
  const pitchY = $derived(CELL_H + 1);

  const enemyLabel = $derived(project.enemy.name.trim() || 'second sprite');

  const goalOn = $derived(usesGoal(project));
  // The goal is the console's ball: 4 pixels wide, as wide as one block.
  const GOAL_ROWS = Array.from({ length: GOAL_HEIGHT }, () => [true, true, true, true, false, false, false, false]);

  function place(row: number, col: number) {
    if (tool === 'goal') {
      const { x, y } = positionForCell(col, row, GOAL_HEIGHT, unit);
      project.goal = { x: Math.min(X_MAX, x), y: Math.min(yMaxFor(project.detail), Math.max(GOAL_HEIGHT, y)) };
      return;
    }
    const who = tool === 'player' ? project.player : project.enemy;
    const height = spriteHeight(who.sprite.rows);
    const { x, y } = positionForCell(col, row, height, unit);
    who.startX = Math.min(X_MAX, x);
    who.startY = Math.min(yMaxFor(project.detail), y);
  }

  function marker(who: { sprite: Project['player']['sprite']; startX: number; startY: number }) {
    const rows = who.sprite.rows.slice(0, spriteHeight(who.sprite.rows));
    const { col, row } = cellForPosition(who.startX, who.startY, rows.length, unit);
    return {
      rows,
      left: 1 + col * pitchX,
      top: 1 + row * pitchY,
      // A sprite pixel is a quarter of a block wide, and one unit of a block's height.
      pixelW: pitchX / 4,
      pixelH: pitchY / unit,
      color: cssColor(who.sprite.color),
    };
  }

  const markers = $derived(screen > 0 ? [] : [
    { key: 'player', ...marker(project.player) },
    ...(project.enemy.enabled ? [{ key: 'enemy', ...marker(project.enemy) }] : []),
    ...(goalOn
      ? [{ key: 'goal', ...marker({ sprite: { rows: GOAL_ROWS, color: project.playfieldColor }, startX: project.goal.x, startY: project.goal.y }) }]
      : []),
  ]);
  // A rule that stops using the goal takes its tool away.
  $effect(() => {
    if ((tool === 'goal' && !goalOn) || screen > 0) tool = 'paint';
  });
</script>

{#if screen === 0}
<div class="tools" role="radiogroup" aria-label="Screen tool">
  <button type="button" role="radio" aria-checked={tool === 'paint'} class="small" class:on={tool === 'paint'} onclick={() => (tool = 'paint')}>
    Paint walls
  </button>
  <button type="button" role="radio" aria-checked={tool === 'player'} class="small" class:on={tool === 'player'} onclick={() => (tool = 'player')}>
    Place player
  </button>
  {#if project.enemy.enabled}
    <button type="button" role="radio" aria-checked={tool === 'enemy'} class="small" class:on={tool === 'enemy'} onclick={() => (tool = 'enemy')}>
      Place {enemyLabel}
    </button>
  {/if}
  {#if goalOn}
    <button type="button" role="radio" aria-checked={tool === 'goal'} class="small" class:on={tool === 'goal'} onclick={() => (tool = 'goal')}>
      Place the goal
    </button>
  {/if}
</div>
{:else}
<p class="muted screen-note">Sprites and the goal start on screen 1. Leave a gap where the player comes in.</p>
{/if}

<div class="scroll-x">
  <div class="stage">
    {#if screen > 0 && project.moreScreens[screen - 1]}
      {#key screen}
        <PixelGrid
          bind:rows={project.moreScreens[screen - 1]}
          onColor={cssColor(project.playfieldColor)}
          offColor={cssColor(project.backgroundColor)}
          cellWidth={CELL_W}
          cellHeight={CELL_H}
          label="Screen {screen + 1} playfield"
        />
      {/key}
    {:else}
    <PixelGrid
      bind:rows={project.playfield}
      onColor={cssColor(project.playfieldColor)}
      offColor={cssColor(project.backgroundColor)}
      cellWidth={CELL_W}
      cellHeight={CELL_H}
      label="Screen playfield"
      onpick={tool === 'paint' ? undefined : place}
    />
    {/if}
    {#each markers as m (m.key)}
      <div
        class="marker"
        class:active={tool === m.key}
        class:goal={m.key === 'goal'}
        style:left="{m.left}px"
        style:top="{m.top}px"
        style:grid-template-columns="repeat({SPRITE_WIDTH}, {m.pixelW}px)"
        style:grid-auto-rows="{m.pixelH}px"
        aria-hidden="true"
      >
        {#each m.rows as row}
          {#each row as on}
            <span style:background={on ? m.color : 'transparent'}></span>
          {/each}
        {/each}
      </div>
    {/each}
  </div>
</div>

<style>
  .tools {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  .screen-note {
    margin: 0 0 10px;
    font-size: 13px;
  }
  .tools .on {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--accent-text);
  }
  .scroll-x {
    overflow-x: auto;
    padding-bottom: 4px;
  }
  .stage {
    position: relative;
    width: max-content;
  }
  .marker {
    position: absolute;
    display: grid;
    pointer-events: none;
    outline: 1px dashed transparent;
    outline-offset: 2px;
  }
  .marker.goal {
    outline-color: color-mix(in srgb, var(--text) 40%, transparent);
  }
  .marker.active {
    outline-color: var(--accent);
  }
</style>
