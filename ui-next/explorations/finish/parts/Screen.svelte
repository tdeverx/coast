<!-- The thing itself, in its last minute. Credits, a last song, a last page. -->
<script lang="ts">
  import { tall, wide } from '../../shared/data'; import type { Case } from '../cases'; import { reduced } from '../../../system/feel';
  let { c, dim = false }: { c: Case; dim?: boolean } = $props(); const screen = $derived(c.kind === 'show' || c.kind === 'film' || c.kind === 'game');
</script>
<div class="screen" class:dim class:book={c.kind === 'book'}>
  <img class="w" src={wide(c.art)} alt="" /><img class="t" src={tall(c.art)} alt="" /><i class="shade"></i>
  {#if screen}<div class="roll" class:still={reduced()}><div>{#each [...c.lines, ''] as l, i}<p class:role={i % 3 === 0 && c.lines[i + 1]}>{l || '\u00a0'}</p>{/each}</div></div>
  {:else if c.kind === 'album'}<div class="album"><img src={tall(c.art)} alt="" /><ol>{#each c.lines as l, i}<li class:on={i === c.lines.length - 1}><span class="nums">{i + 1}</span>{l}</li>{/each}</ol></div>
  {:else}<div class="paper"><div>{#each c.lines as l}<p>{l}</p>{/each}<b>The end</b></div></div>{/if}
</div>
<style>
  .screen { position: absolute; inset: 0; overflow: hidden; background: #000; border-radius: inherit; } .screen > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .t { display: none; } .shade { position: absolute; inset: 0; background: linear-gradient(90deg, transparent 30%, rgb(0 0 0 / .62)), linear-gradient(transparent 60%, rgb(0 0 0 / .5)); }
  .roll { position: absolute; inset: 0 7% 0 auto; width: 300px; overflow: hidden; text-align: center; mask-image: linear-gradient(transparent, #000 20%, #000 78%, transparent); } .roll > div { animation: roll 46s linear infinite; padding-top: 30vh; } .still > div { animation: none; } @keyframes roll { to { transform: translateY(-62%); } } .roll p { font: 650 20px/30px var(--font-sans); text-shadow: 0 1px 8px rgb(0 0 0 / .6); } .roll .role { font: 500 14px/24px var(--font-sans); color: var(--quiet-ink); }
  .album { position: absolute; inset: 0 7% 0 auto; display: flex; align-items: center; gap: 40px; } .album img { width: min(34vw, 380px); aspect-ratio: 1; object-fit: cover; border-radius: 20px; box-shadow: 0 30px 70px rgb(0 0 0 / .55), var(--art-edge); } ol { list-style: none; margin: 0; padding: 0; width: 240px; } li { font: 600 14px/30px var(--font-sans); color: rgb(255 255 255 / .62); display: flex; gap: 14px; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } li span { width: 18px; text-align: right; } .on { color: #fff; }
  .book > img { filter: brightness(.4); } .paper { position: absolute; inset: 9% 0 -4%; margin: auto; width: min(600px, 86%); background: #f5efe2; color: #2a241c; border-radius: 6px; box-shadow: 0 30px 80px rgb(0 0 0 / .6); } .paper div { padding: 14% 13%; display: grid; gap: 20px; } .paper p { font: 400 21px/1.62 Georgia, serif; } .paper b { font: italic 400 19px/1 Georgia, serif; text-align: center; margin-top: 18px; }
  @media (max-width: 767px) { .w { display: none; } .t { display: block; } .roll { inset: 0 0 0 auto; width: 100%; } .album { inset: 90px 24px auto; flex-direction: column; gap: 20px; } .album img { width: 62vw; } li { line-height: 24px; } .paper p { font-size: 18px; } .shade { background: linear-gradient(rgb(0 0 0 / .3), rgb(0 0 0 / .55)); } }
</style>
