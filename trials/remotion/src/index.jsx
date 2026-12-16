import React from 'react';
import { AbsoluteFill, Composition, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Audio, registerRoot } from 'remotion';
const FONT = '"Noto Sans CJK SC", sans-serif';
const smooth = (t, a, b) => { if (t <= a) return 0; if (t >= b) return 1; const u = (t - a) / (b - a); return u * u * (3 - 2 * u); };
const Card = ({ text, sub }) => { const f = useCurrentFrame(); const { fps, durationInFrames } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 200 } }); const out = interpolate(f, [durationInFrames - 6, durationInFrames], [1, 0], { extrapolateLeft: 'clamp' });
  return <AbsoluteFill style={{ background: '#2b0d10', color: '#f4efe6', fontFamily: FONT, alignItems: 'center', justifyContent: 'center', opacity: out }}>
    <div style={{ position: 'absolute', left: 80, top: 0, bottom: 0, width: 6, background: 'rgba(201,194,184,.5)' }} />
    <div style={{ fontSize: 58, fontWeight: 700, transform: 'translateY(' + (1 - s) * 30 + 'px)', opacity: s }}>{text}</div>
    <div style={{ fontSize: 26, color: '#c9c2b8', marginTop: 24, opacity: s }}>{sub}</div></AbsoluteFill>; };
const Screen = ({ shot, keys, W, H, Z }) => { const f = useCurrentFrame(); const { fps } = useVideoConfig(); const t = f / fps;
  let z = 1, cx = W / 2, cy = H / 2;
  for (const k of keys) { const v = smooth(t, k.inT, k.focusT) - smooth(t, k.focusT + 0.9, k.outT); if (t >= k.inT && t <= k.outT) { cx = k.x; cy = k.y; } z += (Z - 1) * v; }
  const vw = W / z, vh = H / z; const x0 = Math.min(Math.max(cx - vw / 2, 0), W - vw), y0 = Math.min(Math.max(cy - vh / 2, 0), H - vh);
  const cap = shot.caps.find(c => t >= c[0] && t <= c[1]);
  return <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', width: W, height: H, transformOrigin: '0 0', transform: 'scale(' + z + ') translate(' + (-x0) + 'px,' + (-y0) + 'px)' }}>
      <OffthreadVideo src={staticFile('take.webm')} startFrom={Math.round(shot.src[0] * fps)} muted style={{ width: W, height: H }} /></div>
    {cap && <div style={{ position: 'absolute', bottom: 82, left: 0, right: 0, textAlign: 'center' }}><span style={{ background: 'rgba(43,13,16,.82)', color: '#f4efe6', fontFamily: FONT, fontWeight: 700, fontSize: 34, padding: '8px 14px' }}>{cap[2]}</span></div>}
    {shot.note && t >= shot.note[0] && t <= shot.note[1] && <div style={{ position: 'absolute', top: 32, right: 36, background: 'rgba(244,239,230,.9)', color: '#2b0d10', fontFamily: FONT, fontWeight: 700, fontSize: 22, padding: '4px 8px' }}>{shot.note[2]}</div>}
  </AbsoluteFill>; };
export const Demo = ({ sb, zoomKeys }) => { const { fps } = useVideoConfig(); const beat = 60 / sb.bpm; let at = 0;
  return <AbsoluteFill style={{ background: '#2b0d10' }}>{sb.shots.map(sh => { const d = Math.round(sh.beats * beat * fps); const from = at; at += d;
    return <Sequence key={sh.id} from={from} durationInFrames={d}>{sh.kind === 'screen' ? <Screen shot={sh} keys={zoomKeys[sh.id] || []} W={1280} H={720} Z={1.7} /> : <Card text={sh.text} sub={sh.sub} />}</Sequence>; })}
    <Audio src={staticFile('beat.wav')} /></AbsoluteFill>; };
const Root = () => { const p = require('../props.json'); const beat = 60 / p.sb.bpm; const total = p.sb.shots.reduce((s, x) => s + Math.round(x.beats * beat * 25), 0);
  return <Composition id="Demo" component={Demo} durationInFrames={total} fps={25} width={1280} height={720} defaultProps={p} />; };
registerRoot(Root);
