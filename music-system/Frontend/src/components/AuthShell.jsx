import BridgeArt from './BridgeArt.jsx';

export default function AuthShell({ headline, blurb, title, children }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <BridgeArt />
        <section className="auth-intro">
          <h1>{headline}</h1>
          <p>{blurb}</p>
        </section>
        <section className="auth-panel">
          <h2>{title}</h2>
          {children}
        </section>
      </div>
    </div>
  );
}
