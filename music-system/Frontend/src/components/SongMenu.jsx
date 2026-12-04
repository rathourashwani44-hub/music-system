import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal, Heart, ListPlus, ListMusic, Disc3, MinusCircle, Plus, ChevronLeft } from 'lucide-react';
import { api } from '../api.js';
import { useLike } from '../hooks.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function SongMenu({ song, onRemove, removeLabel = 'Remove from playlist', className = '' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [view, setView] = useState('main');
  const [playlists, setPlaylists] = useState(null);
  const [newName, setNewName] = useState('');
  const btn = useRef(null);
  const menu = useRef(null);
  const { isLiked, toggleLike } = useLike();
  const { enqueue } = usePlayer();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (menu.current?.contains(e.target) || btn.current?.contains(e.target)) return;
      setOpen(false);
    };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', () => setOpen(false), { once: true, capture: true });
    window.addEventListener('resize', () => setOpen(false), { once: true });
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const openMenu = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (open) return setOpen(false);
    const r = btn.current.getBoundingClientRect();
    setPos({
      top: Math.max(8, Math.min(r.bottom + 8, window.innerHeight - 330)),
      left: Math.max(8, Math.min(r.right - 230, window.innerWidth - 238)),
    });
    setView('main');
    setOpen(true);
  };

  const showPlaylists = async () => {
    setView('playlists');
    if (playlists) return;
    try {
      setPlaylists((await api.get('/playlists')).playlists);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const addTo = async (pl) => {
    try {
      const d = await api.post(`/playlists/${pl._id}/songs`, { songId: song._id });
      toast(d.added ? `Added to ${pl.name}` : `Already in ${pl.name}`);
      setOpen(false);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const createAndAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      const { playlist } = await api.post('/playlists', { name: newName.trim() });
      await api.post(`/playlists/${playlist._id}/songs`, { songId: song._id });
      toast(`Added to ${playlist.name}`);
      setPlaylists(null);
      setNewName('');
      setOpen(false);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const item = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  return (
    <>
      <button ref={btn} className={`icon-btn glass-btn ${className}`} onClick={openMenu} aria-label="More options" aria-haspopup="menu" aria-expanded={open}>
        <MoreHorizontal size={18} />
      </button>
      {open &&
        createPortal(
          <div ref={menu} className="menu" style={{ top: pos.top, left: pos.left }} role="menu" onClick={(e) => e.stopPropagation()}>
            {view === 'main' ? (
              <>
                <button role="menuitem" onClick={item(() => { toggleLike(song); setOpen(false); })}>
                  <Heart size={16} fill={isLiked(song._id) ? 'currentColor' : 'none'} />
                  {isLiked(song._id) ? 'Remove from liked songs' : 'Add to liked songs'}
                </button>
                <button role="menuitem" onClick={item(showPlaylists)}>
                  <ListPlus size={16} /> Add to playlist
                </button>
                <button role="menuitem" onClick={item(() => { enqueue(song); toast('Added to queue'); setOpen(false); })}>
                  <ListMusic size={16} /> Add to queue
                </button>
                {song.album?._id && (
                  <button role="menuitem" onClick={item(() => { setOpen(false); navigate(`/albums/${song.album._id}`); })}>
                    <Disc3 size={16} /> Go to album
                  </button>
                )}
                {onRemove && (
                  <button role="menuitem" onClick={item(() => { onRemove(song); setOpen(false); })}>
                    <MinusCircle size={16} /> {removeLabel}
                  </button>
                )}
              </>
            ) : (
              <>
                <button className="menu-back" onClick={item(() => setView('main'))}>
                  <ChevronLeft size={16} /> Choose a playlist
                </button>
                <div className="menu-scroll">
                  {playlists === null && <p className="menu-note">Loading…</p>}
                  {playlists?.length === 0 && <p className="menu-note">No playlists yet. Create one below.</p>}
                  {playlists?.map((p) => (
                    <button key={p._id} role="menuitem" onClick={item(() => addTo(p))}>
                      <ListMusic size={16} /> <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
                <form className="menu-new" onSubmit={createAndAdd}>
                  <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New playlist name" maxLength={80} />
                  <button type="submit" className="icon-btn" aria-label="Create playlist and add song" disabled={!newName.trim()}>
                    <Plus size={16} />
                  </button>
                </form>
              </>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
