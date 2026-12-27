"use client";
import { resolverUrl } from "../../lib/resolver";
import { useState, useContext, useRef } from "react";
import {
  ArrowUpRight,
  Link2,
  Clipboard,
  Check,
  Bookmark,
  Download,
  RotateCcw,
  Maximize2,
  X,
  Copy,
  FileCode2,
} from "lucide-react";
import { Studio, geometries, readSaved, key, type Geometry } from "./session";
import { buildEyocodeKitHtml, ensureSvgScales } from "./eyocode_kit_html";
import { downloadTextFile } from "./download";

const sample = "EYO1-AYAY36HDVBX02DKD";
const render = (id: string, g: Geometry) =>
  "/api/svg/" + id + "?geometry=" + g + "&size=768";
export function CreateBinaryCodeForm() {
  const { current, setCurrent } = useContext(Studio);
  const [draft, setDraft] = useState("");
  const [choice, choose] = useState<Geometry>("phyllotaxis");
  const [busy, setBusy] = useState(false);
  const [notice, say] = useState("");
  const [error, fail] = useState("");
  const zoom = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const geometry = current?.geometry ?? choice;
  const id = current?.eyocode ?? sample;
  const src = render(id, geometry);
  const resolver = resolverUrl(id, typeof window === "undefined" ? "" : window.location.origin);
  function select(g: Geometry) {
    choose(g);
    say("");
    fail("");
    if (current) setCurrent({ ...current, geometry: g });
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    fail("");
    say("");
    try {
      const r = await fetch("/api/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: draft.trim() }),
      });
      const data = await r.json();
      if (!data.ok) {
        fail(data.error);
        return;
      }
      setCurrent({
        geometry,
        eyocode: data.eyocode,
        canonicalUrl: data.canonicalUrl,
      });
    } catch {
      fail("Could not create the code. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function exportCode(mode: "white" | "clear" | "kit") {
    if (!current) return;
    fail("");
    try {
      const r = await fetch(src + (mode === "white" ? "&bg=%23ffffff" : ""));
      if (!r.ok) throw Error();
      const svg = await r.text();
      if (mode === "kit") {
        const kit = buildEyocodeKitHtml({
          eyocodeId: id,
          resolverUrl: resolver,
          canonicalUrl: current.canonicalUrl,
          geometry,
          svgInline: ensureSvgScales(svg),
          generatedAtIso: new Date().toISOString(),
        });
        downloadTextFile(
          "eyocode-kit-" + id + ".html",
          kit,
          "text/html;charset=utf-8",
        );
      } else
        downloadTextFile(
          id + "_" + geometry + "_" + mode + ".svg",
          svg,
          "image/svg+xml",
        );
    } catch {
      fail("Export failed. Try again.");
    }
  }
  function save() {
    if (!current) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(
          [current, ...readSaved().filter((x) => x.eyocode !== id)].slice(
            0,
            50,
          ),
        ),
      );
      say("Saved in this browser.");
    } catch {
      fail("Allow local storage to save a code.");
    }
  }
  async function clipboard() {
    try {
      if (current) {
        await navigator.clipboard.writeText(resolver);
        say("Resolver link copied.");
      } else {
        setDraft(await navigator.clipboard.readText());
        field.current?.focus();
      }
    } catch {
      fail(
        current
          ? "Copy the link from Open resolver."
          : "Paste your link directly into the field.",
      );
    }
  }
  return (
    <section className="studio">
      <div className="editor">
        <small className="eyebrow">
          <i /> Binary code generator
        </small>
        <h1>
          Give your link
          <br />a <em>signature</em>
          <b>.</b>
        </h1>
        <p>Turn a URL into a geometric, black-and-white code.</p>
        <form onSubmit={create} className="uk-form-stacked">
          <label className="uk-form-label" htmlFor="url">
            Destination URL
          </label>
          <div className="field">
            <Link2 size={20} />
            <input
              className="uk-input"
              type="url"
              id="url"
              required
              maxLength={4096}
              ref={field}
              readOnly={!!current}
              disabled={busy}
              value={current?.canonicalUrl ?? draft}
              placeholder="https://example.com"
              onChange={(e) => {
                setDraft(e.target.value);
                fail("");
              }}
            />
            {current ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(current.canonicalUrl);
                  choose(geometry);
                  setCurrent(null);
                  say("");
                  field.current?.focus();
                }}
              >
                Edit
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={clipboard}>
                <Clipboard size={15} /> Paste
              </button>
            )}
          </div>
          <fieldset disabled={busy}>
            <legend>Choose a style</legend>
            <div className="styles">
              {geometries.map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={geometry === g}
                  onClick={() => select(g)}
                >
                  <img src={render(sample, g)} alt="" width="56" height="56" />
                  {g}
                  {geometry === g && <Check size={14} />}
                </button>
              ))}
            </div>
          </fieldset>
          {!current ? (
            <button
              className="uk-button uk-button-primary primary"
              disabled={busy}
            >
              {busy ? "Generating…" : "Generate EYOCODE"}
              <ArrowUpRight size={21} />
            </button>
          ) : (
            <div className="exports">
              <button
                className="primary uk-button"
                type="button"
                onClick={() => exportCode("clear")}
              >
                <Download size={18} />
                Download SVG
              </button>
              <button type="button" onClick={() => exportCode("white")}>
                White BG
              </button>
              <button type="button" onClick={() => exportCode("kit")}>
                <FileCode2 size={16} />
                HTML kit
              </button>
            </div>
          )}
        </form>
        {current && (
          <div className="actions">
            <button onClick={save}>
              <Bookmark /> Save
            </button>
            <button onClick={clipboard}>
              <Copy /> Copy link
            </button>
            <a href={resolver} target="_blank" rel="noreferrer">
              Open resolver <ArrowUpRight />
            </a>
            <button
              onClick={() => {
                setCurrent(null);
                setDraft("");
                say("");
                fail("");
                choose("phyllotaxis");
              }}
            >
              <RotateCcw /> New
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div role="status">{notice}</div>
      </div>
      <div className="stage uk-card">
        <div className="stagebar">
          <small>
            <i />
            {current ? "Generated code" : "Live preview"}
          </small>
          <button
            title="Enlarge preview"
            aria-label="Enlarge preview"
            onClick={() => zoom.current?.showModal()}
          >
            <Maximize2 size={17} />
          </button>
        </div>
        <div className="paper">
          <img
            key={src}
            src={src}
            alt={geometry + " EYOCODE"}
            onError={() => fail("Preview unavailable. Please reload.")}
          />
        </div>
        <div className="caption">
          <strong>{geometry}</strong>
          <small>{current ? id : "Sample · SVG"}</small>
        </div>
      </div>
      <dialog ref={zoom} aria-label="Large preview">
        <button
          className="close"
          aria-label="Close"
          onClick={() => zoom.current?.close()}
        >
          <X />
        </button>
        <img src={src} alt={geometry + " enlarged"} />
      </dialog>
    </section>
  );
}
