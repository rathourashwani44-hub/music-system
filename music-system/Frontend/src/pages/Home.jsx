import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Pause, Heart, Disc3, Flame, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, fmtTime, timeAgo, mediaUrl } from '../api.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLike } from '../hooks.js';
import { useToast } from '../context/ToastContext.jsx';
import Cover from '../components/Cover.jsx';
import SongCard from '../components/SongCard.jsx';
import Empty from '../components/Empty.jsx';

function Hero({ songs }) {
  const [i, setI] = useState(0);
  const { current, playing, play, toggle } = usePlayer();
  const { isLiked, toggleLike } = useLike();
  const song = songs[i % songs.length];
  const active = current?._id === song._id;
  const go = (d) => setI((x) => (x + d + songs.length) % songs.length);

  return (
    <section className="hero" key={song._id} aria-label="Trending song">
      <div className="hero-bg">
        {song.coverUrl && <img src={mediaUrl(song.coverUrl)} alt="" />}
      </div>
      <div className="hero-shade" />
      <span className="chip trending"><Flame size={14} /> Trending Song</span>

      <div className="hero-art">
        <Cover src={song.coverUrl} seed={song.title} alt={`${song.title} cover`} />
      </div>

      <div className="hero-body">
        <div className="chips">
          <span className="chip">{song.genre}</span>
          {song.album && song.album.title !== song.genre && <span className="chip">{song.album.title}</span>}
        </div>
        <h1>{song.title}</h1>
        <p>
          By {song.artist}{song.album ? `, from the album ${song.album.title}` : ''}. {fmtTime(song.duration)} long,
          played {song.plays} {song.plays === 1 ? 'time' : 'times'} and liked by {song.likes} {song.likes === 1 ? 'listener' : 'listeners'}.
        </p>
        <div className="hero-actions">
          <button className="btn-white" onClick={() => (active ? toggle() : play(song, songs))}>
            {active && playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
            {active && playing ? 'Pause' : 'Play'}
          </button>
          {song.album && (
            <Link className="btn-outline" to={`/albums/${song.album._id}`}><Disc3 size={20} /> Album</Link>
          )}
          <button className={`round-outline ${isLiked(song._id) ? 'liked' : ''}`} onClick={() => toggleLike(song)} aria-label={isLiked(song._id) ? 'Unlike' : 'Like'} aria-pressed={isLiked(song._id)}>
            <Heart size={20} fill={isLiked(song._id) ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {songs.length > 1 && (
        <div className="hero-nav">
          <button className="glass round-btn" onClick={() => go(-1)} aria-label="Previous trending song"><ChevronLeft size={22} /></button>
          <button className="glass round-btn" onClick={() => go(1)} aria-label="Next trending song"><ChevronRight size={22} /></button>
        </div>
      )}
    </section>
  );
}

function NewReleases({ songs }) {
  const { current, playing, play, toggle } = usePlayer();
  return (
    <section className="panel glass tall" aria-labelledby="nr-title">
      <header className="panel-head">
        <h2 id="nr-title">New Releases</h2>
        <span className="sort">Sort by <b>Today</b></span>
      </header>
      <div className="panel-scroll">
        {songs.length === 0 && <Empty title="No songs yet" />}
        {songs.map((s) => {
          const active = current?._id === s._id;
          return (
            <button key={s._id} className="tile" onClick={() => (active ? toggle() : play(s, songs))} aria-label={`Play ${s.title}`}>
              <Cover src={s.coverUrl} seed={s.title} className="tile-cover" alt="" />
              <span className="tile-shade" />
              <span className="tile-text">
                <strong className="truncate-2">{s.title}</strong>
                <small className="truncate">{s.artist}</small>
              </span>
              <span className="mini-play">{active && playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ContinueListening({ songs }) {
  const { current, playing, play, toggle } = usePlayer();
  return (
    <section className="panel glass" aria-labelledby="cl-title">
      <header className="panel-head"><h2 id="cl-title">Continue Listening</h2></header>
      <div className="panel-scroll short">
        {songs.length === 0 && <p className="muted pad">Songs you play will show up here.</p>}
        {songs.map((s) => {
          const active = current?._id === s._id;
          return (
            <div key={s._id} className="recent-item">
              <Cover src={s.coverUrl} seed={s.title} className="recent-cover" alt="" />
              <div className="recent-text">
                <strong className="truncate">{s.title}</strong>
                <small className="truncate muted">{s.artist} · {timeAgo(s.playedAt)}</small>
              </div>
              <button className="round-soft" onClick={() => (active ? toggle() : play(s, songs))} aria-label={`Play ${s.title}`}>
                {active && playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function Home() {
  const { hasRole } = useAuth();
  const { playsVersion } = usePlayer();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([api.get('/songs/trending?limit=6'), api.get('/songs/new?limit=8'), api.get('/songs/recommended?limit=8')])
      .then(([t, n, r]) => setData({ trending: t.songs, fresh: n.songs, recommended: r.songs }))
      .catch((e) => toast(e.message, 'error'));
  }, [toast]);

  const loadRecent = useCallback(() => api.get('/songs/recent?limit=8').then((d) => setRecent(d.songs)).catch(() => {}), []);
  useEffect(() => { loadRecent(); }, [loadRecent, playsVersion]);

  if (!data) return <div className="splash">Loading your music…</div>;
  if (!data.trending.length)
    return (
      <Empty title="The catalogue is empty">
        {hasRole('artist', 'admin') ? <>Upload your first song in the <Link to="/studio">Studio</Link>.</> : 'Check back soon for new music.'}
      </Empty>
    );

  return (
    <div className="home">
      <aside className="home-side">
        <NewReleases songs={data.fresh} />
        <ContinueListening songs={recent} />
      </aside>
      <div className="home-main">
        <Hero songs={data.trending} />
        <section aria-labelledby="yml">
          <header className="row-head">
            <h2 id="yml">You might like</h2>
            <Link className="see-all" to="/browse">See all</Link>
          </header>
          <div className="card-grid">
            {data.recommended.slice(0, 4).map((s) => <SongCard key={s._id} song={s} list={data.recommended} />)}
          </div>
        </section>
      </div>
    </div>
  );
}
