<!-- One email as a mail app shows it: who it is from, the subject, then the email itself in a space as wide as asked. The mail app is drawn plain on purpose, it is not Coast. -->
<script lang="ts">
  import type { Asked, Idea } from './ideas';
  let { idea, asked }: { idea: Idea; asked: Asked } = $props();
  const made = $derived(idea.make(asked));
</script>

<article class:day={asked.day} class:phone={asked.phone} style:background={made.ground}>
  <header><strong>{asked.letter.subject}</strong><span>Coast</span></header>
  <!-- eslint-disable-next-line svelte/no-at-html-tags (made by ideas.ts from our own words) -->
  <div class="email">{@html made.html}</div>
</article>

<style>
  article { width: min(100%, 720px); border-radius: var(--radius); overflow: hidden; outline: 1px solid var(--fill-quiet); text-align: start; }
  article.phone { width: min(100%, 390px); }
  header { display: flex; flex-direction: column; padding: var(--space-gap) var(--space-edge); background: #1e1e20; color: #fff; font: var(--text-small); }
  header strong { font: var(--text-body); }
  .day header { background: #fff; color: #000; }
  .email { max-width: 600px; margin: 0 auto; }
</style>
