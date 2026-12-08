<script lang="ts">
  // A walkthrough: one step at a time, shown above the editors so it stays in
  // view while the person does what it says.
  import type { GuideStep } from '../lib/help';

  interface Props {
    title: string;
    steps: GuideStep[];
    step: number;
    onstep: (step: number) => void;
    onclose: () => void;
  }
  let { title, steps, step, onstep, onclose }: Props = $props();

  const current = $derived(steps[step] ?? steps[0]);
  const last = $derived(step >= steps.length - 1);
</script>

<aside class="guide" aria-label={title}>
  <div class="head">
    <span class="count">{title}: step {step + 1} of {steps.length}</span>
    <button type="button" class="quiet small" onclick={onclose}>Close the walkthrough</button>
  </div>
  <h2>{current.title}</h2>
  {#each current.text as paragraph}
    <p>{paragraph}</p>
  {/each}
  <div class="buttons">
    <button type="button" class="small" onclick={() => onstep(step - 1)} disabled={step === 0}>Back</button>
    {#if last}
      <button type="button" class="small primary" onclick={onclose}>Finish</button>
    {:else}
      <button type="button" class="small primary" onclick={() => onstep(step + 1)}>Next</button>
    {/if}
  </div>
</aside>

<style>
  .guide {
    background: var(--surface);
    border: 1px solid var(--accent);
    border-left-width: 4px;
    border-radius: 12px;
    padding: 12px 16px 14px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .count {
    font-size: 13px;
    color: var(--text-muted);
  }
  h2 {
    font-size: 16px;
    margin: 4px 0 6px;
  }
  p {
    margin: 0 0 8px;
    font-size: 14px;
    max-width: 68ch;
  }
  .buttons {
    display: flex;
    gap: 8px;
    margin-top: 4px;
  }
  .buttons .primary {
    min-width: 72px;
  }
</style>
