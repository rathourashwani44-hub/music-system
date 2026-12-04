import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, ArrowLeft } from 'lucide-react';
import { api } from '../api.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import Cover from '../components/Cover.jsx';
import SongRow from '../components/SongRow.jsx';
import Empty from '../components/Empty.jsx';

export default function AlbumPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const { play } = usePlayer();

  useEffect(() => {
    setData(null);
    api.get(`/albums/${id}`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <Empty title="Album not found">{error} <Link to="/browse">Back to browse</Link></Empty>;
  if (!data) return <div className="splash">Loading…</div>;
  const { album, songs } = data;
  const total = songs.reduce((n, s) => n + (s.duration || 0), 0);

  return (
    <div className="stack">
      <Link to="/browse" className="back"><ArrowLeft size={16} /> Browse</Link>
      <header className="album-head glass">
        <Cover src={album.coverUrl} seed={album.title} className="album-hero-cover" alt={`${album.title} cover`} />
        <div>
          <h1>{album.title}</h1>
          {album.description && <p>{album.description}</p>}
          <p className="muted">{songs.length} {songs.length === 1 ? 'song' : 'songs'}, {Math.round(total / 60)} min</p>
          {songs.length > 0 && <button className="btn-white" onClick={() => play(songs[0], songs)}><Play size={18} fill="currentColor" /> Play album</button>}
        </div>
      </header>
      <section className="panel glass">
        {songs.length === 0 ? <Empty title="No songs in this album yet" /> : (
          <div className="song-list">{songs.map((s, i) => <SongRow key={s._id} song={s} index={i} list={songs} />)}</div>
        )}
      </section>
    </div>
  );
}
