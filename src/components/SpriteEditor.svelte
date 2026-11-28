<script lang="ts">
  // Draws one 8-pixel-wide sprite and picks its colour.
  import type { Snippet } from 'svelte';
  import ColorPicker from './ColorPicker.svelte';
  import PixelGrid from './PixelGrid.svelte';
  import { cssColor } from '../lib/palette';
  import { emptyRows, SPRITE_MAX_HEIGHT, SPRITE_WIDTH, type Sprite } from '../lib/project';

  interface Props {
    sprite: Sprite;
    backgroundColor: number;
    label: string;
    /** Extra controls shown beside the grid. */
    children?: Snippet;
  }
  let { sprite = $bindable(), backgroundColor, label, children }: Props = $props();
</script>

<div class="sprite-row">
  <div class="grid-col">
    <PixelGrid
      bind:rows={sprite.rows}
      onColor={cssColor(sprite.color)}
      offColor={cssColor(backgroundColor)}
      cellWidth={20}
      cellHeight={25}
      {label}
    />
    <button type="button" class="quiet small" onclick={() => (sprite.rows = emptyRows(SPRITE_WIDTH, SPRITE_MAX_HEIGHT))}>
      Clear
    </button>
  </div>
  <div class="controls">
    <ColorPicker bind:value={sprite.color} label="Colour" />
    {@render children?.()}
  </div>
</div>

<style>
  .sprite-row {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .grid-col {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-start;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
</style>
