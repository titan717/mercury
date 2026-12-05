import { Hero } from "./Hero";
import { Mark } from "./live/icons";
import { OpenButton } from "./OpenButton";
import { chapters, Story } from "./Story";

export function App() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="nav">
        <a className="brand" href="./" aria-label="Mercury, home">
          <Mark size={22} />
          <span>Mercury</span>
        </a>
        <nav className="nav-links" aria-label="Sections">
          {chapters.slice(0, 4).map((c) => (
            <a key={c.id} href={`#${c.id}`}>
              {c.id === "messages" ? "Messages" : c.id[0].toUpperCase() + c.id.slice(1)}
            </a>
          ))}
        </nav>
        <div className="nav-r">
          <a className="nav-quiet" href="/login">
            Sign in
          </a>
          <OpenButton label="Open" plain />
        </div>
      </header>
      <main id="main">
        <Hero />
        <Story />
        <section className="close" aria-labelledby="close-t">
          <div className="close-copy">
            <h2 id="close-t">Start with one conversation</h2>
            <p>
              Sign up with a username, an email and a password. Or open the demo first; nothing in it is saved.
            </p>
            <div className="close-act">
              <OpenButton big />
              <a className="link" href="/signup">
                Create an account
              </a>
            </div>
          </div>
          <div className="wordmark" aria-hidden="true" data-word="Mercury" />
        </section>
      </main>
      <footer className="foot">
        <span>Mercury. Direct messages, team docks and coding agents.</span>
        <nav aria-label="Footer">
          <a href="/hello">Open Mercury</a>
          <a href="/login">Sign in</a>
          <a href="/signup">Create account</a>
        </nav>
      </footer>
    </>
  );
}
