<script lang="ts">
  // Draws rows of on/off blocks as a small picture, each row in its own colours.
  import { cssColor } from '../lib/palette';

  interface Row {
    blocks: boolean[];
    color: number;
    background: number;
  }
  interface Props {
    rows: Row[];
    /** Size of one block on the page, in CSS pixels. */
    blockWidth: number;
    rowHeight: number;
    label: string;
  }
  let { rows, blockWidth, rowHeight, label }: Props = $props();

  let canvas: HTMLCanvasElement;
  const columns = $derived(rows[0]?.blocks.length ?? 0);

  $effect(() => {
    const context = canvas.getContext('2d');
    if (!context) return;
    rows.forEach((row, y) => {
      row.blocks.forEach((on, x) => {
        context.fillStyle = cssColor(on ? row.color : row.background);
        context.fillRect(x, y, 1, 1);
      });
    });
  });
</script>

<div class="frame" role="img" aria-label={label}>
  <canvas
    bind:this={canvas}
    width={columns}
    height={rows.length}
    style:width="{columns * blockWidth}px"
    style:height="{rows.length * rowHeight}px"
    aria-hidden="true"
  ></canvas>
</div>

<style>
  .frame {
    max-width: 100%;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  canvas {
    display: block;
    max-width: 100%;
    image-rendering: pixelated;
  }
</style>
