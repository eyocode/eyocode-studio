import Link from "next/link";
export default function About() {
  return (
    <article>
      <small>About EYOCODE</small>
      <h1>One link, four forms.</h1>
      <p>
        EYOCODE gives a web address a visual identity. The same link can form a
        spiral on a poster or a flower on a business card.
      </p>
      <h2>What the dots carry</h2>
      <p>
        Each drawing carries a short EYO1 identifier. The server keeps the
        destination and redirects visitors from /r/ followed by that identifier.
        The original link stays the same when the geometry changes.
      </p>
      <h2>Where your links live</h2>
      <p>
        Generating a code saves the link on this server. The Save button also
        keeps a shortcut in this browser. Anyone who knows a resolver address
        can follow it.
      </p>
      <Link href="/docs">Read the guide →</Link>
    </article>
  );
}
