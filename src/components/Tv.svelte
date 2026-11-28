<script lang="ts">
  // The emulator screen. Keys reach the game only while the TV has focus,
  // so typing in the editor never moves the player.
  import { onMount } from 'svelte';
  import { Emulator } from '../lib/emulator';

  let canvas: HTMLCanvasElement;
  let screen: HTMLDivElement;
  let emulator: Emulator | null = null;
  let running = $state(false);
  let focused = $state(false);

  onMount(() => {
    emulator = new Emulator(canvas, screen);
    const onResize = () => emulator?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      void emulator?.stop();
    };
  });

  export async function play(rom: Uint8Array) {
    if (!emulator) throw new Error('The emulator is not ready yet.');
    await emulator.play(rom);
    running = true;
    emulator.resize();
    screen.focus();
  }

  /** Switches the console off: the picture freezes and the sound stops. */
  export async function stop() {
    await emulator?.stop();
    running = false;
  }

  export async function reset() {
    await emulator?.reset();
    screen.focus();
  }
</script>

<!-- The screen must take keyboard focus so the game, not the page, gets the arrow keys. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="tv"
  class:focused
  bind:this={screen}
  tabindex="0"
  role="application"
  aria-label="Game screen. Click here, then use the arrow keys."
  onfocus={() => (focused = true)}
  onblur={() => (focused = false)}
>
  <canvas bind:this={canvas}></canvas>
  {#if !running}
    <p class="hint"><span>Press <strong>Play</strong> to build your game and run it here.</span></p>
  {:else if !focused}
    <p class="hint overlay">Click the screen to control the game</p>
  {/if}
</div>

<style>
  .tv {
    position: relative;
    aspect-ratio: 4 / 3;
    width: 100%;
    background: #000;
    border-radius: 10px;
    overflow: hidden;
    outline: 2px solid transparent;
    outline-offset: 2px;
    box-shadow: 0 0 0 1px var(--border);
  }
  .tv.focused {
    outline-color: var(--accent);
  }
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .hint {
    position: absolute;
    inset: 0;
    margin: 0;
    display: grid;
    place-items: center;
    color: #c8c8c8;
    font-size: 15px;
    text-align: center;
    padding: 16px;
  }
  .hint.overlay {
    inset: auto 0 0 0;
    padding: 8px;
    background: rgb(0 0 0 / 0.6);
    font-size: 13px;
  }
</style>
