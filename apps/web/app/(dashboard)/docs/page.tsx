import Link from "next/link";
export default function Guide() {
  return (
    <article>
      <small>Studio guide</small>
      <h1>From link to artwork.</h1>
      <h2>01 &nbsp; Choose a destination</h2>
      <p>
        Paste a public HTTP or HTTPS URL. Anyone with the resolver link can
        visit it. Avoid private documents, passwords and temporary access links.
      </p>
      <h2>02 &nbsp; Pick a geometry</h2>
      <p>
        Switch between Phyllotaxis, Rose, Hypotrochoid and Fibonacci. Each draws
        the same identifier in a different arrangement. The dots, corner markers
        and spacing are part of the code.
      </p>
      <h2>03 &nbsp; Export and verify</h2>
      <p>
        Open the resolver to check the destination. Download a transparent SVG
        for a light background, a white SVG for consistent contrast, or an HTML
        kit with embedding examples. Keep the original proportions.
      </p>
      <h2>04 &nbsp; Share a working link</h2>
      <p>
        This is a custom binary format. Standard QR readers cannot decode it.
        Include a clickable resolver link. Localhost links work only on the
        machine running the server. Regenerate production kits on your public
        domain.
      </p>
      <Link href="/">Open studio →</Link>
    </article>
  );
}
