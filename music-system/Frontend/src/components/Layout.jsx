import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Bell, ChevronDown, LogOut, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { api, timeAgo, mediaUrl } from '../api.js';
import Cover from './Cover.jsx';
import Player from './Player.jsx';

const ROLE_LABEL = { user: 'listener', artist: 'artist', admin: 'administrator' };

function useOutsideClose(ref, open, close) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => !ref.current?.contains(e.target) && close();
    const k = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => {
      document.removeEventListener('mousedown', h);
      document.removeEventListener('keydown', k);
    };
  }, [open, ref, close]);
}

function SearchBox() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [q, setQ] = useState(location.pathname === '/browse' ? params.get('q') || '' : '');
  const first = useRef(true);

  // keep the box in sync when leaving the browse page
  useEffect(() => {
    if (location.pathname !== '/browse') setQ('');
  }, [location.pathname]);

  // debounce: typing jumps to /browse?q=...
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if (q.trim()) navigate(`/browse?q=${encodeURIComponent(q.trim())}`, { replace: location.pathname === '/browse' });
      else if (location.pathname === '/browse') navigate('/browse', { replace: true });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <form className="glass search" role="search" onSubmit={(e) => { e.preventDefault(); navigate(`/browse?q=${encodeURIComponent(q.trim())}`); }}>
      <Search size={20} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search songs, artists, genres" aria-label="Search songs" />
    </form>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [songs, setSongs] = useState([]);
  const [seen, setSeen] = useState(() => Number(localStorage.getItem('notifSeen') || 0));
  const ref = useRef(null);
  const { play } = usePlayer();
  useOutsideClose(ref, open, () => setOpen(false));

  useEffect(() => {
    api.get('/songs/new?limit=6').then((d) => setSongs(d.songs)).catch(() => {});
  }, []);

  const newest = songs[0] ? new Date(songs[0].createdAt).getTime() : 0;
  const unread = newest > seen;

  const toggle = () => {
    setOpen((o) => !o);
    if (!open && newest) {
      localStorage.setItem('notifSeen', String(newest));
      setSeen(newest);
    }
  };

  return (
    <div className="dropdown-wrap" ref={ref}>
      <button className="glass round-btn bell" onClick={toggle} aria-label="New releases" aria-expanded={open}>
        <Bell size={20} />
        {unread && <span className="dot" />}
      </button>
      {open && (
        <div className="dropdown glass-strong notif" role="menu">
          <h4>New releases</h4>
          {songs.length === 0 && <p className="muted pad">Nothing new yet.</p>}
          {songs.map((s) => (
            <button key={s._id} className="notif-item" onClick={() => { play(s, songs); setOpen(false); }}>
              <Cover src={s.coverUrl} seed={s.title} className="mini-cover" alt="" />
              <span className="notif-text">
                <strong className="truncate">{s.title}</strong>
                <small className="truncate muted">{s.artist} · {timeAgo(s.createdAt)}</small>
              </span>
              <Play size={16} fill="currentColor" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClose(ref, open, () => setOpen(false));
  return (
    <div className="dropdown-wrap" ref={ref}>
      <button className="glass user-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="avatar">{user.username[0].toUpperCase()}</span>
        <span className="user-meta">
          <strong className="truncate">{user.username}</strong>
          <small>{ROLE_LABEL[user.role]}</small>
        </span>
        <ChevronDown size={18} className={open ? 'flip' : ''} />
      </button>
      {open && (
        <div className="dropdown glass-strong account" role="menu">
          <p className="muted pad truncate">{user.email}</p>
          <button className="menu-btn" onClick={logout}>
            <LogOut size={16} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { hasRole } = useAuth();
  const { current } = usePlayer();
  const bg = current?.coverUrl;

  return (
    <div className={`app ${current ? 'has-player' : ''}`}>
      <div className="app-bg" aria-hidden="true">
        {bg && <img key={bg} src={mediaUrl(bg)} alt="" />}
      </div>
      <header className="topbar">
        <SearchBox />
        <nav className="tabs" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/browse">Browse</NavLink>
          <NavLink to="/library">Library</NavLink>
          <NavLink to="/playlists">Playlists</NavLink>
          {hasRole('artist', 'admin') && <NavLink to="/studio">Studio</NavLink>}
          {hasRole('admin') && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <Notifications />
        <UserMenu />
      </header>
      <main className="page">
        <Outlet />
      </main>
      <Player />
    </div>
  );
}
