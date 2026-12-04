import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { api } from '../api.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SongRow from '../components/SongRow.jsx';
import Empty from '../components/Empty.jsx';

export default function Library() {
  const [tab, setTab] = useState('liked');
  const [songs, setSongs] = useState(null);
  const { play } = usePlayer();
  const { user } = useAuth();
  const toast = useToast();

  useEffect(() => {
    setSongs(null);
    api.get(tab === 'liked' ? '/songs/liked' : '/songs/recent?limit=30').then((d) => setSongs(d.songs)).catch((e) => toast(e.message, 'error'));
  }, [tab, toast]);

  // an unliked song disappears from the Liked tab immediately
  const visible = tab === 'liked' && songs ? songs.filter((s) => user.likedSongs.includes(s._id)) : songs;

  return (
    <div className="stack">
      <header className="page-head">
        <h1>Your library</h1>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'liked'} className={tab === 'liked' ? 'on' : ''} onClick={() => setTab('liked')}>Liked songs</button>
          <button role="tab" aria-selected={tab === 'recent'} className={tab === 'recent' ? 'on' : ''} onClick={() => setTab('recent')}>Recently played</button>
        </div>
      </header>
      <section className="panel glass">
        {visible === null ? (
          <p className="muted pad">Loading…</p>
        ) : visible.length === 0 ? (
          <Empty title={tab === 'liked' ? 'No liked songs yet' : 'Nothing played yet'}>
            {tab === 'liked' ? 'Tap the heart on any song to keep it here.' : 'Play a song and it will appear here.'}
          </Empty>
        ) : (
          <>
            <button className="btn-white small" onClick={() => play(visible[0], visible)}><Play size={16} fill="currentColor" /> Play all</button>
            <div className="song-list">
              {visible.map((s, i) => <SongRow key={s._id} song={s} index={i} list={visible} />)}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
