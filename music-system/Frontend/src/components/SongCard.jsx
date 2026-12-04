import { Play, Pause } from 'lucide-react';
import Cover from './Cover.jsx';
import SongMenu from './SongMenu.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';

export default function SongCard({ song, list }) {
  const { current, playing, play, toggle } = usePlayer();
  const active = current?._id === song._id;
  return (
    <article className={`song-card ${active ? 'active' : ''}`}>
      <Cover src={song.coverUrl} seed={song.title} className="card-cover" alt={`${song.title} cover`} />
      <div className="card-shade" />
      <div className="card-menu"><SongMenu song={song} /></div>
      <div className="card-body">
        <span className="card-genre">{song.genre}</span>
        <h3 className="truncate-2">{song.title}</h3>
        <p className="truncate">{song.artist}{song.album ? ` — ${song.album.title}` : ''}</p>
      </div>
      <button className="play-fab" onClick={() => (active ? toggle() : play(song, list))} aria-label={active && playing ? `Pause ${song.title}` : `Play ${song.title}`}>
        {active && playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
      </button>
    </article>
  );
}
