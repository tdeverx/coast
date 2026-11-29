<script lang="ts">
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';

  let { label, hint, error = 'Incorrect PIN. Try again.', oncomplete }: {
    label: string; hint?: string; error?: string; oncomplete: (digits: string) => boolean | string | Promise<boolean | string>;
  } = $props();
  let digits = $state('');
  let rejected = $state(false);
  let rejection = $state('');
  let checking = $state(false);
  const inputId = $props.id();
  const hintId = inputId + '-hint';

  function focus(input: HTMLInputElement) {
    input.focus({ preventScroll: true });
  }

  async function enter(input: HTMLInputElement) {
    digits = input.value.replace(/[^0-9]/g, '').slice(0, 4);
    input.value = digits;
    rejected = false;
    if (digits.length < 4 || checking) return;
    checking = true;
    try {
      const result = await oncomplete(digits);
      if (result === true) return;
      rejection = typeof result === 'string' ? result : error;
      digits = input.value = '';
      rejected = true;
    } finally {
      checking = false;
    }
  }
</script>

<div class="pin">
  <div class="pin-entry">
    <div class="pin-slots" aria-hidden="true">
      {#each [0, 1, 2, 3] as index (index)}
        <AuthSurface>
          <label for={inputId} class="menu-row pin-slot" class:current={index === digits.length}>
            {#if digits[index]}<span class="pin-dot"></span>{/if}
          </label>
        </AuthSurface>
      {/each}
    </div>
    <input use:focus id={inputId} aria-label={label} type="password" inputmode="numeric" autocomplete="off" aria-describedby={hint || rejected ? hintId : undefined}
      readonly={checking} aria-busy={checking} aria-invalid={rejected || undefined} oninput={event => enter(event.currentTarget)} />
  </div>
  {#if rejected || hint}
    <p class:muted={!rejected} id={hintId} role={rejected ? 'alert' : undefined}>{rejected ? rejection : hint}</p>
  {/if}
</div>

<style>
  .pin { display: grid; justify-items: center; gap: var(--auth-action-gap); }
  .pin p { margin: 0; max-inline-size: min(100%, 38ch); font-size: var(--text-sm); line-height: var(--leading-normal); text-align: center; text-wrap: balance; }
  .pin p[role='alert'] { color: var(--danger); }
  .pin-entry {
    position: relative;
    --pin-size: var(--control-hero-height);
  }
  .pin-slots { display: grid; grid-template-columns: repeat(4, var(--pin-size)); gap: var(--auth-action-gap); }
  .pin-slot {
    display: grid;
    place-items: center;
    min-block-size: calc(var(--pin-size) - 2 * var(--menu-frame-inset));
    padding: 0;
    cursor: text;
  }
  .pin-entry:focus-within .current { color: var(--ink); background: var(--control-hover-fill); }
  .pin-dot { inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
  .pin-entry input { position: absolute; inset-inline-start: 50%; inset-block-start: 50%; inline-size: 1px; block-size: 1px; opacity: 0; font-size: var(--text-xl); }
</style>
