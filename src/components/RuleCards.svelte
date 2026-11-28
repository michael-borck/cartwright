<script lang="ts">
  // The game's rules as "When ... then ..." cards built from drop-downs.
  import {
    ACTION_TYPES,
    SCORE_STEPS,
    SOUND_NAMES,
    TRIGGER_TYPES,
    newAction,
    newRule,
    type ActionType,
    type Rule,
    type TriggerType,
  } from '../lib/project';

  interface Props {
    rules: Rule[];
    enemyName: string;
  }
  let { rules = $bindable(), enemyName }: Props = $props();

  const name = $derived(enemyName.trim() || 'the second sprite');

  const triggerLabel = (type: TriggerType): string =>
    ({
      touch: `the player touches ${name}`,
      fire: 'the fire button is pressed',
      timer: 'time passes',
      'no-lives': 'there are no lives left',
    })[type];

  const actionLabel = (type: ActionType): string =>
    ({
      score: 'add to the score',
      'lose-life': 'lose a life',
      'player-home': 'send the player back to the start',
      'enemy-home': `send ${name} back to its start`,
      'enemy-random': `move ${name} to a random place`,
      sound: 'play a sound',
      'game-over': 'end the game',
    })[type];

  // "No lives left" can't lose another life.
  const actionsFor = (rule: Rule) =>
    ACTION_TYPES.filter((type) => !(rule.when.type === 'no-lives' && type === 'lose-life'));
</script>

<div class="cards">
  {#each rules as rule, r (rule.id)}
    <article class="card">
      <div class="line">
        <span class="word">When</span>
        <select bind:value={rule.when.type} aria-label="When this happens">
          {#each TRIGGER_TYPES as type}
            <option value={type}>{triggerLabel(type)}</option>
          {/each}
        </select>
        {#if rule.when.type === 'timer'}
          <span>every</span>
          <input class="seconds" type="number" min="1" max="60" bind:value={rule.when.seconds} aria-label="Seconds" />
          <span>{rule.when.seconds === 1 ? 'second' : 'seconds'}</span>
        {/if}
        <button type="button" class="quiet small remove" onclick={() => rules.splice(r, 1)}>
          Delete rule
        </button>
      </div>

      {#each rule.then as action, a}
        <div class="line then">
          <span class="word">{a === 0 ? 'then' : 'and'}</span>
          <select bind:value={action.type} aria-label="Do this">
            {#each actionsFor(rule) as type}
              <option value={type}>{actionLabel(type)}</option>
            {/each}
          </select>
          {#if action.type === 'score'}
            <select bind:value={action.points} aria-label="Points">
              {#each SCORE_STEPS as points}
                <option value={points}>{points} {points === 1 ? 'point' : 'points'}</option>
              {/each}
            </select>
          {:else if action.type === 'sound'}
            <select bind:value={action.sound} aria-label="Sound">
              {#each SOUND_NAMES as sound}
                <option value={sound}>{sound}</option>
              {/each}
            </select>
          {/if}
          {#if rule.then.length > 1}
            <button type="button" class="quiet small icon" onclick={() => rule.then.splice(a, 1)} aria-label="Remove this step">×</button>
          {/if}
        </div>
      {/each}

      <button type="button" class="quiet small add" onclick={() => rule.then.push(newAction('sound'))}>+ and…</button>
    </article>
  {:else}
    <p class="empty">No rules yet. Without rules, nothing happens when things touch.</p>
  {/each}

  <button type="button" onclick={() => rules.push(newRule('touch'))}>+ Add a rule</button>
</div>

<style>
  .cards {
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
  .card {
    width: 100%;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent);
    border-radius: 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }
  .line.then {
    padding-left: 12px;
  }
  .word {
    font-weight: 600;
    min-width: 42px;
  }
  .remove {
    margin-left: auto;
  }
  .icon {
    padding: 2px 9px;
    font-size: 16px;
    line-height: 1.1;
  }
  .add {
    align-self: flex-start;
    margin-left: 12px;
  }
  .seconds {
    width: 64px;
    padding: 5px 8px;
  }
  select {
    max-width: 100%;
  }
  .empty {
    color: var(--text-muted);
    font-size: 14px;
    margin: 0;
  }
</style>
