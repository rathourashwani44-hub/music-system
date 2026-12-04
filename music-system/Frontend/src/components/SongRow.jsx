import { Link } from 'react-router-dom';
import { Play, Pause, Heart } from 'lucide-react';
import Cover from './Cover.jsx';
import SongMenu from './SongMenu.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useLike } from '../hooks.js';
import { fmtTime } from '../api.js';

export default function SongRow({ song, index, list, onRemove, removeLabel, extra }) {
  const { current, playing, play, toggle } = usePlayer();
  const { isLiked, toggleLike } = useLike();
  const active = current?._id === song._id;

  const onPlay = () => (active ? toggle() : play(song, list));

  return (
    <div className={`song-row ${active ? 'active' : ''}`} onDoubleClick={() => play(song, list)}>
      <button className="row-play" onClick={onPlay} aria-label={active && playing ? `Pause ${song.title}` : `Play ${song.title}`}>
        <span className="row-index">{active && playing ? <span className="eq"><i /><i /><i /></span> : index + 1}</span>
        <span className="row-icon">{active && playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</span>
      </button>
      <div className="row-main">
        <Cover src={song.coverUrl} seed={song.title} className="row-cover" alt="" />
        <div className="row-text">
          <strong className="truncate">{song.title}</strong>
          <span className="truncate muted">{song.artist}</span>
        </div>
      </div>
      <div className="row-album truncate muted">
        {song.album ? <Link to={`/albums/${song.album._id}`}>{song.album.title}</Link> : '—'}
      </div>
      {extra && <div className="row-extra muted">{extra}</div>}
      <button className={`icon-btn ${isLiked(song._id) ? 'liked' : ''}`} onClick={() => toggleLike(song)} aria-label={isLiked(song._id) ? 'Unlike' : 'Like'} aria-pressed={isLiked(song._id)}>
        <Heart size={18} fill={isLiked(song._id) ? 'currentColor' : 'none'} />
      </button>
      <span className="row-time muted">{fmtTime(song.duration)}</span>
      <SongMenu song={song} onRemove={onRemove} removeLabel={removeLabel} />
    </div>
  );
}
