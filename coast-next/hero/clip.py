"""Makes a moving picture out of a still one, with black bars burnt in, to stand in for a trailer.
python3 coast-next/hero/clip.py <picture> <out.webm>
The video is 1280 x 720 and its film 1280 x 536, 92 px down: the `part` a `Hero` takes."""
import subprocess, sys

picture, out = sys.argv[1:3]
def shot(n, zoom, x, y, frames=96):
    return f"[0:v]scale=2560:-2,zoompan=z='{zoom}':x='{x}':y='{y}':d={frames}:s=1280x536:fps=24,setsar=1[s{n}]"
middle_x, middle_y = 'iw/2-(iw/zoom/2)', 'ih/2-(ih/zoom/2)'
shots = [shot(0, '1.15+on*0.002', f'{middle_x}+on*2', middle_y), shot(1, '1.9-on*0.002', 'on*4', 'ih*0.12'), shot(2, '1.5', f'iw*0.33-on*2', 'ih*0.3-on*0.8')]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', picture, '-f', 'lavfi', '-i', 'sine=f=110:d=12', '-f', 'lavfi', '-i', 'sine=f=164.8:d=12', '-filter_complex',
    ';'.join(shots) + ';[s0][s1][s2]concat=n=3,pad=1280:720:0:92:black[v];[1:a][2:a]amix=2,volume=0.4,afade=in:d=2,afade=out:st=10:d=2[a]',
    '-map', '[v]', '-map', '[a]', '-t', '12', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-c:a', 'libopus', '-b:a', '48k', out], check=True)
