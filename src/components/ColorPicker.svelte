<script lang="ts">
  // The 2600's 128 NTSC colours: 16 hues across, 8 brightness levels down.
  import { HUES, LUMAS, basicHex, colorValue, cssColor } from '../lib/palette';

  interface Props {
    value: number;
    label: string;
  }
  let { value = $bindable(), label }: Props = $props();

  let open = $state(false);
</script>

<div class="picker">
  <button
    type="button"
    class="current"
    aria-expanded={open}
    onclick={() => (open = !open)}
    title="Choose a colour"
  >
    <span class="chip" style:background={cssColor(value)}></span>
    <span>{label}</span>
    <code>{basicHex(value)}</code>
  </button>

  {#if open}
    <div class="swatches" role="listbox" aria-label="{label} colour">
      {#each Array.from({ length: LUMAS }, (_, l) => l) as luma}
        {#each Array.from({ length: HUES }, (_, h) => h) as hue}
          {@const v = colorValue(hue, luma)}
          <button
            type="button"
            role="option"
            aria-selected={v === (value & 0xfe)}
            class="swatch"
            style:background={cssColor(v)}
            title={basicHex(v)}
            onclick={() => {
              value = v;
              open = false;
            }}
          ></button>
        {/each}
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .current {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    align-self: flex-start;
  }
  .chip {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    border: 1px solid var(--border);
  }
  code {
    color: var(--text-muted);
    font-size: 12px;
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(16, 16px);
    grid-auto-rows: 16px;
    gap: 2px;
    padding: 6px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 8px;
    width: max-content;
    max-width: 100%;
    overflow-x: auto;
  }
  .swatch {
    width: 16px;
    height: 16px;
    padding: 0;
    border: 0;
    border-radius: 3px;
    cursor: pointer;
  }
  .swatch[aria-selected='true'] {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
</style>
