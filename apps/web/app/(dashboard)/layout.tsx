"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, X } from "lucide-react";
import { useState, useRef } from "react";
import { Studio, readSaved, type Entry } from "../ui/session";

export default function Dashboard({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [current, setCurrent] = useState<Entry | null>(null);
  const [saved, setSaved] = useState<Entry[]>([]);
  const popup = useRef<HTMLDialogElement>(null);
  function open() {
    try {
      setSaved(readSaved());
    } catch {
      setSaved([]);
    }
    popup.current?.showModal();
  }
  return (
    <Studio.Provider value={{ current, setCurrent }}>
      <header>
        <div className="wrap uk-flex uk-flex-middle uk-flex-between">
          <Link href="/" className="brand">
            <img src="/icon.svg" width="34" alt="" />
            EYOCODE
          </Link>
          <nav>
            {[
              ["/", "Studio"],
              ["/docs", "Guide"],
              ["/about", "About"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <button className="pill" onClick={open}>
            <Bookmark size={16} />
            Saved
          </button>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap uk-flex uk-flex-between">
        <span>EYOCODE &nbsp; / &nbsp; Binary v1</span>
        <Link href="/docs">How it works ↗</Link>
      </footer>
      <dialog ref={popup} aria-label="Saved codes">
        <button
          className="close"
          aria-label="Close"
          onClick={() => popup.current?.close()}
        >
          <X />
        </button>
        <h2>Saved codes</h2>
        <p>Stored in this browser on this device.</p>
        {!saved.length && (
          <p>Generate a code and choose Save to keep it here.</p>
        )}
        {saved.map((item) => (
          <Link
            key={item.eyocode}
            className="saved"
            href="/"
            onClick={() => {
              setCurrent(item);
              popup.current?.close();
            }}
          >
            <img
              width="58"
              alt=""
              src={"/api/svg/" + item.eyocode + "?geometry=" + item.geometry}
            />
            <span>
              {item.canonicalUrl}
              <small>{item.eyocode}</small>
            </span>
          </Link>
        ))}
      </dialog>
    </Studio.Provider>
  );
}
