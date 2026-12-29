/** by hand: pixels across, enough for a row in the sidebar on a sharp screen */
const WIDE = 960;
/** What is on the screen right now, as a small picture. Only for this page: it is never sent anywhere. Nothing when the browser keeps it to itself. */
export function stillOf(video: HTMLVideoElement | undefined): string | undefined {
  if (!video?.videoWidth || video.readyState < 2) return;
  const canvas = document.createElement('canvas'), wide = Math.min(WIDE, video.videoWidth);
  canvas.width = wide; canvas.height = Math.round(wide * video.videoHeight / video.videoWidth);
  try { canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height); return canvas.toDataURL('image/jpeg'); } catch { return; }
}
