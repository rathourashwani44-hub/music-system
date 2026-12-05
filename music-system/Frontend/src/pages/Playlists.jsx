import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ListMusic, Trash2 } from 'lucide-react';
import { api, mediaUrl } from '../api.js';
import { useToast } from '../context/ToastContext.jsx';
import Cover from '../components/Cover.jsx';
import Empty from '../components/Empty.jsx';

export default function Playlists() {
  const [lists, setLists] = useState(null);
  const [name, setName] = useState('');
  const toast = useToast();
  const load = () => api.get('/playlists').then((d) => setLists(d.playlists)).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await api.post('/playlists', { name: name.trim() });
      setName('');
      toast('Playlist created');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”? The songs stay in the catalogue.`)) return;
    try {
      await api.del(`/playlists/${p._id}`);
      toast('Playlist deleted');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="stack">
      <header className="page-head">
        <h1>Playlists</h1>
        <form className="inline-form" onSubmit={create}>
          <input className="glass-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New playlist name" maxLength={80} aria-label="New playlist name" />
          <button className="btn-white small" disabled={!name.trim()}><Plus size={16} /> Create</button>
        </form>
      </header>
      {lists === null ? (
        <p className="muted">Loading…</p>
      ) : lists.length === 0 ? (
        <Empty title="No playlists yet">Name one above, or use “Add to playlist” on any song.</Empty>
      ) : (
        <div className="pl-grid">
          {lists.map((p) => (
            <div key={p._id} className="pl-card glass">
              <Link to={`/playlists/${p._id}`} className="pl-link">
                <div className="mosaic">
                  {p.covers.length ? p.covers.slice(0, 4).map((c, i) => <img key={i} src={mediaUrl(c)} alt="" loading="lazy" />) : <div className="mosaic-empty"><ListMusic size={34} /></div>}
                </div>
                <strong className="truncate">{p.name}</strong>
                <small className="muted">{p.songCount} {p.songCount === 1 ? 'song' : 'songs'}</small>
              </Link>
              <button className="icon-btn danger" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Trash2 size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
