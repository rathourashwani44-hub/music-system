import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Play, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import { api } from '../api.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SongRow from '../components/SongRow.jsx';
import Empty from '../components/Empty.jsx';

export default function PlaylistDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pl, setPl] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const { play } = usePlayer();
  const toast = useToast();

  useEffect(() => {
    api.get(`/playlists/${id}`).then((d) => { setPl(d.playlist); setName(d.playlist.name); }).catch((e) => setError(e.message));
  }, [id]);

  const rename = async (e) => {
    e.preventDefault();
    try {
      const d = await api.put(`/playlists/${id}`, { name });
      setPl((p) => ({ ...p, name: d.playlist.name }));
      setEditing(false);
      toast('Playlist renamed');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const removeSong = async (song) => {
    try {
      await api.del(`/playlists/${id}/songs/${song._id}`);
      setPl((p) => ({ ...p, songs: p.songs.filter((s) => s._id !== song._id) }));
      toast('Removed from playlist');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const del = async () => {
    if (!window.confirm(`Delete “${pl.name}”?`)) return;
    try {
      await api.del(`/playlists/${id}`);
      toast('Playlist deleted');
      navigate('/playlists');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (error) return <Empty title="Playlist not found">{error} <Link to="/playlists">Back to playlists</Link></Empty>;
  if (!pl) return <div className="splash">Loading…</div>;

  return (
    <div className="stack">
      <Link to="/playlists" className="back"><ArrowLeft size={16} /> Playlists</Link>
      <header className="page-head">
        {editing ? (
          <form className="inline-form" onSubmit={rename}>
            <input className="glass-input big" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Playlist name" />
            <button className="btn-white small" disabled={!name.trim()}>Save</button>
            <button type="button" className="btn-outline small" onClick={() => { setEditing(false); setName(pl.name); }}>Cancel</button>
          </form>
        ) : (
          <div>
            <h1>{pl.name}</h1>
            <p className="muted">{pl.songs.length} {pl.songs.length === 1 ? 'song' : 'songs'}</p>
          </div>
        )}
        <div className="head-actions">
          {pl.songs.length > 0 && <button className="btn-white" onClick={() => play(pl.songs[0], pl.songs)}><Play size={18} fill="currentColor" /> Play</button>}
          <button className="round-outline" onClick={() => setEditing(true)} aria-label="Rename playlist"><Pencil size={18} /></button>
          <button className="round-outline" onClick={del} aria-label="Delete playlist"><Trash2 size={18} /></button>
        </div>
      </header>
      <section className="panel glass">
        {pl.songs.length === 0 ? (
          <Empty title="This playlist is empty">Find songs in <Link to="/browse">Browse</Link> and use “Add to playlist”.</Empty>
        ) : (
          <div className="song-list">
            {pl.songs.map((s, i) => <SongRow key={s._id} song={s} index={i} list={pl.songs} onRemove={removeSong} />)}
          </div>
        )}
      </section>
    </div>
  );
}
