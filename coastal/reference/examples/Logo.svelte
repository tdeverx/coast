<script module lang="ts">
  import type { About } from '../examples';
  /** Made up: a word, in a glow or without. */
  const drawn = (glow: boolean) => {
    if (typeof document === 'undefined') return '';
    const sheet = Object.assign(document.createElement('canvas'), { width: 600, height: 260 }), pen = sheet.getContext('2d')!;
    pen.font = '800 120px sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = 'white';
    if (glow) { pen.shadowColor = 'deepskyblue'; pen.shadowBlur = 70; }
    pen.fillText('SALT', 300, 130);
    return sheet.toDataURL();
  };
  export const about: About = { base: { name: 'Salt', src: drawn(true) }, more: [{ title: 'src', all: { 'With a glow': {}, 'Only letters': { src: drawn(false) } } }] };
</script>
<script lang="ts">
  import { Logo } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Logo {...options} />
