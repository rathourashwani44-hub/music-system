import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Play } from 'lucide-react';
import { api } from '../api.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import SongRow from '../components/SongRow.jsx';
import Cover from '../components/Cover.jsx';
import Empty from '../components/Empty.jsx';

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const genre = params.get('genre') || '';
  const sort = params.get('sort') || 'new';
  const [songs, setSongs] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [genres, setGenres] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const { play } = usePlayer();
  const toast = useToast();

  useEffect(() => { api.get('/songs/genres').then((d) => setGenres(d.genres)).catch(() => {}); }, []);

  const load = useCallback(
    async (p) => {
      setLoading(true);
      const qs = new URLSearchParams({ page: p, limit: 20, sort });
      if (q) qs.set('q', q);
      if (genre) qs.set('genre', genre);
      try {
        const d = await api.get(`/songs?${qs}`);
        setSongs((prev) => (p === 1 ? d.songs : [...prev, ...d.songs]));
        setTotal(d.total);
        setPage(d.page);
        setPages(d.pages);
      } catch (e) {
        toast(e.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [q, genre, sort, toast]
  );

  useEffect(() => { load(1); }, [load]);
  useEffect(() => {
    api.get(`/albums?limit=12${q ? `&q=${encodeURIComponent(q)}` : ''}`).then((d) => setAlbums(d.albums)).catch(() => {});
  }, [q]);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <div className="stack">
      <header className="page-head">
        <h1>{q ? `Results for “${q}”` : 'Browse'}</h1>
        <p className="muted">{loading && !songs.length ? 'Searching…' : `${total} ${total === 1 ? 'song' : 'songs'}`}</p>
      </header>

      {albums.length > 0 && (
        <section aria-label="Albums">
          <h2 className="sub">Albums</h2>
          <div className="album-strip">
            {albums.map((a) => (
              <Link key={a._id} to={`/albums/${a._id}`} className="album-tile">
                <Cover src={a.coverUrl} seed={a.title} className="album-cover" alt="" />
                <strong className="truncate">{a.title}</strong>
                <small className="muted">{a.songCount} {a.songCount === 1 ? 'song' : 'songs'}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="panel glass" aria-label="Songs">
        <div className="filters">
          <div className="chips-scroll" role="group" aria-label="Genre">
            <button className={`chip-btn ${!genre ? 'on' : ''}`} onClick={() => setParam('genre', '')}>All</button>
            {genres.map((g) => (
              <button key={g} className={`chip-btn ${genre === g ? 'on' : ''}`} onClick={() => setParam('genre', g)}>{g}</button>
            ))}
          </div>
          <label className="select-wrap">
            <span className="sr">Sort songs</span>
            <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'new' ? '' : e.target.value)}>
              <option value="new">Newest</option>
              <option value="popular">Most played</option>
              <option value="title">A to Z</option>
            </select>
          </label>
          {songs.length > 0 && (
            <button className="btn-white small" onClick={() => play(songs[0], songs)}><Play size={16} fill="currentColor" /> Play all</button>
          )}
        </div>

        {!loading && songs.length === 0 ? (
          <Empty title="No songs found">Try a different search or clear the genre filter.</Empty>
        ) : (
          <div className="song-list">
            {songs.map((s, i) => <SongRow key={s._id} song={s} index={i} list={songs} />)}
          </div>
        )}
        {page < pages && (
          <button className="btn-outline center" onClick={() => load(page + 1)} disabled={loading}>{loading ? 'Loading…' : 'Load more'}</button>
        )}
      </section>
    </div>
  );
}
