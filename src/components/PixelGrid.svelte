<script lang="ts">
  // A grid of on/off cells you paint by clicking or dragging.
  // The first cell you touch decides whether the drag paints or erases.
  interface Props {
    rows: boolean[][];
    onColor: string;
    offColor: string;
    /** Cell width and height in CSS pixels. */
    cellWidth: number;
    cellHeight: number;
    label: string;
    /** When set, clicking a cell calls this instead of painting. */
    onpick?: (row: number, col: number) => void;
  }
  let { rows = $bindable(), onColor, offColor, cellWidth, cellHeight, label, onpick }: Props = $props();

  let painting = $state(false);
  let paintValue = true;

  function cellAt(event: PointerEvent): { r: number; c: number } | null {
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-cell]');
    if (!el) return null;
    return { r: Number(el.dataset.r), c: Number(el.dataset.c) };
  }

  function down(event: PointerEvent) {
    const cell = cellAt(event);
    if (!cell) return;
    if (onpick) {
      onpick(cell.r, cell.c);
      return;
    }
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    painting = true;
    paintValue = !rows[cell.r][cell.c];
    rows[cell.r][cell.c] = paintValue;
  }

  function move(event: PointerEvent) {
    if (!painting) return;
    const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
    const el = target?.closest<HTMLElement>('[data-cell]');
    if (!el) return;
    const r = Number(el.dataset.r);
    const c = Number(el.dataset.c);
    if (rows[r]?.[c] !== undefined && rows[r][c] !== paintValue) rows[r][c] = paintValue;
  }

  function up() {
    painting = false;
  }
</script>

<div
  class="grid"
  class:picking={!!onpick}
  role="grid"
  aria-label={label}
  tabindex="-1"
  style:--cols={rows[0]?.length ?? 0}
  style:--cw="{cellWidth}px"
  style:--ch="{cellHeight}px"
  onpointerdown={down}
  onpointermove={move}
  onpointerup={up}
  onpointercancel={up}
>
  {#each rows as row, r}
    {#each row as on, c}
      <div
        class="cell"
        role="gridcell"
        aria-selected={on}
        data-cell
        data-r={r}
        data-c={c}
        style:background={on ? onColor : offColor}
      ></div>
    {/each}
  {/each}
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cw));
    grid-auto-rows: var(--ch);
    gap: 1px;
    background: var(--grid-line);
    border: 1px solid var(--grid-line);
    width: max-content;
    touch-action: none;
    user-select: none;
    cursor: crosshair;
  }
  .grid.picking {
    cursor: pointer;
  }
  .cell {
    width: var(--cw);
    height: var(--ch);
  }
</style>
