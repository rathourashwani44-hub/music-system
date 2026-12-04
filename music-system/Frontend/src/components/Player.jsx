import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, Heart, ListMusic, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useLike } from '../hooks.js';
import { fmtTime } from '../api.js';
import Cover from './Cover.jsx';

export default function Player() {
  const p = usePlayer();
  const { isLiked, toggleLike } = useLike();
  const [showQueue, setShowQueue] = useState(false);
  const [prevVol, setPrevVol] = useState(0.8);
  const s = p.current;
  if (!s) return null;

  const dur = p.duration || s.duration || 0;
  const pct = dur ? (p.time / dur) * 100 : 0;
  const muted = p.volume === 0;

  return (
    <footer className="player glass-strong" aria-label="Player">
      {showQueue && (
        <div className="queue glass-strong" role="dialog" aria-label="Up next">
          <div className="queue-head">
            <h4>Up next</h4>
            <button className="icon-btn" onClick={() => setShowQueue(false)} aria-label="Close queue"><X size={18} /></button>
          </div>
          <ol>
            {p.queue.map((q, i) => (
              <li key={q._id}>
                <button className={i === p.index ? 'active' : ''} onClick={() => p.goTo(i)}>
                  <Cover src={q.coverUrl} seed={q.title} className="mini-cover" alt="" />
                  <span className="notif-text">
                    <strong className="truncate">{q.title}</strong>
                    <small className="truncate muted">{q.artist}</small>
                  </span>
                  <small className="muted">{fmtTime(q.duration)}</small>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="player-track">
        <Cover src={s.coverUrl} seed={s.title} className="player-cover" alt="" />
        <div className="player-text">
          <strong className="truncate">{s.title}</strong>
          <span className="truncate muted">
            {p.error || (s.album ? <Link to={`/albums/${s.album._id}`}>{s.artist}</Link> : s.artist)}
          </span>
        </div>
        <button className={`icon-btn ${isLiked(s._id) ? 'liked' : ''}`} onClick={() => toggleLike(s)} aria-label={isLiked(s._id) ? 'Unlike' : 'Like'} aria-pressed={isLiked(s._id)}>
          <Heart size={20} fill={isLiked(s._id) ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="player-center">
        <div className="controls">
          <button className={`icon-btn ${p.shuffle ? 'on' : ''}`} onClick={() => p.setShuffle(!p.shuffle)} aria-label="Shuffle" aria-pressed={p.shuffle}><Shuffle size={18} /></button>
          <button className="icon-btn" onClick={p.prev} aria-label="Previous"><SkipBack size={22} fill="currentColor" /></button>
          <button className="play-main" onClick={p.toggle} aria-label={p.playing ? 'Pause' : 'Play'}>
            {p.playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
          <button className="icon-btn" onClick={p.next} aria-label="Next"><SkipForward size={22} fill="currentColor" /></button>
          <button className={`icon-btn ${p.repeat !== 'off' ? 'on' : ''}`} onClick={p.cycleRepeat} aria-label={`Repeat ${p.repeat}`}>
            {p.repeat === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
          </button>
        </div>
        <div className="seek">
          <span>{fmtTime(p.time)}</span>
          <input
            type="range" min="0" max={dur || 0} step="0.1" value={Math.min(p.time, dur || 0)}
            onChange={(e) => p.seek(Number(e.target.value))}
            style={{ '--pct': `${pct}%` }} aria-label="Seek"
          />
          <span>{fmtTime(dur)}</span>
        </div>
      </div>

      <div className="player-extra">
        <button className={`icon-btn ${showQueue ? 'on' : ''}`} onClick={() => setShowQueue((v) => !v)} aria-label="Queue" aria-expanded={showQueue}><ListMusic size={20} /></button>
        <button className="icon-btn" onClick={() => (muted ? p.setVolume(prevVol || 0.8) : (setPrevVol(p.volume), p.setVolume(0)))} aria-label={muted ? 'Unmute' : 'Mute'}>
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <input
          className="volume" type="range" min="0" max="1" step="0.01" value={p.volume}
          onChange={(e) => p.setVolume(Number(e.target.value))}
          style={{ '--pct': `${p.volume * 100}%` }} aria-label="Volume"
        />
      </div>
    </footer>
  );
}
