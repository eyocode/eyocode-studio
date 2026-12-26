// apps/web/app/ui/eyocode_kit_html.ts
//
// EYOCODE Kit (HTML) generator — extracted from CreateBinaryCodeForm.tsx
// Produces a standalone HTML page with previews + embed snippets.
//
// NOTE: This file is client-safe (string builder + helpers only).

/**
 * Make the injected <svg> scale to fit its container reliably.
 */
export function ensureSvgScales(svg: string) {
  if (!svg || !svg.includes("<svg")) return svg;

  return svg.replace(/<svg\b([^>]*)>/i, (_m, attrsRaw) => {
    const attrs = String(attrsRaw)
      .replace(/\swidth="[^"]*"/gi, "")
      .replace(/\sheight="[^"]*"/gi, "");

    const hasPAR = /preserveAspectRatio\s*=/.test(attrs);
    const par = hasPAR ? "" : ` preserveAspectRatio="xMidYMid meet"`;

    return `<svg${attrs}${par} width="100%" height="100%" style="display:block; width:100%; height:100%;">`;
  });
}

function escapeHtml(s: string) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function escapeHtmlAttr(s: string) {
  return escapeHtml(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * Build the downloadable "EYOCODE Kit" HTML page.
 */
export function buildEyocodeKitHtml(args: {
  eyocodeId: string;
  resolverUrl: string;
  canonicalUrl?: string;
  geometry: string;
  svgInline: string;
  generatedAtIso: string;
}) {
  const { eyocodeId, resolverUrl, canonicalUrl = "", geometry, svgInline, generatedAtIso } = args;

  const svgForCode = String(svgInline ?? "").trim();

  const embedCode = `<a href="${resolverUrl}" aria-label="Open link from EYOCODE" style="display:block; width:100%;">
  <span style="display:block; width:100%; max-width:520px;">
    ${svgForCode}
  </span>
</a>`;

  const ad1 = `<div style="max-width:720px;padding:22px;border-radius:24px;background:#0b0c10;color:#fff;border:1px solid rgba(0,0,0,.08);font-family:system-ui">
  <div style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">
    <div>
      <div style="font-size:12px;letter-spacing:.14em;opacity:.75">SPECIAL OFFER</div>
      <div style="font-size:28px;font-weight:700;line-height:1.1;margin-top:6px">Save 20% today</div>
      <div style="opacity:.8;margin-top:8px">Scan to redeem • No code needed</div>
    </div>
    <div style="background:#fff;border-radius:18px;padding:14px;min-width:220px">
      <a href="${resolverUrl}" aria-label="Redeem offer">
        <div style="width:200px;max-width:100%">${svgForCode}</div>
      </a>
      <div style="font-size:11px;color:#111;opacity:.65;margin-top:8px;text-align:center">Scan to open</div>
    </div>
  </div>
</div>`;

  const ad2 = `<div style="max-width:760px;border:1px solid rgba(0,0,0,.08);border-radius:26px;overflow:hidden;font-family:system-ui;background:#ffffff">
  <div style="padding:22px 22px 0">
    <div style="font-size:12px;letter-spacing:.14em;color:#6b7280">DISCOVER</div>
    <div style="font-size:28px;font-weight:750;line-height:1.1;margin-top:6px;color:#111827">A better experience in one scan</div>
    <div style="margin-top:10px;color:#6b7280">Menus • tickets • product info • signups</div>
  </div>
  <div style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:18px 22px 22px">
    <div style="flex:1;min-width:240px;color:#111827">
      <ul style="margin:0;padding-left:18px;color:#374151;line-height:1.7">
        <li>Fast, camera-friendly</li>
        <li>Looks premium on print</li>
        <li>Works on light backgrounds</li>
      </ul>
    </div>
    <div style="background:#f3f4f6;border-radius:18px;padding:14px">
      <a href="${resolverUrl}">
        <div style="width:220px;max-width:100%">${svgForCode}</div>
      </a>
    </div>
  </div>
</div>`;

  const ad3 = `<div style="max-width:760px;padding:22px;border-radius:26px;background:#111827;color:#fff;font-family:system-ui">
  <div style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">
    <div style="min-width:240px">
      <div style="font-size:12px;letter-spacing:.14em;opacity:.8">WELCOME</div>
      <div style="font-size:28px;font-weight:750;line-height:1.1;margin-top:6px">Get started in seconds</div>
      <div style="opacity:.82;margin-top:10px">Scan to join, download, or learn more.</div>
      <div style="margin-top:12px;display:inline-block;padding:10px 14px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.14);font-size:13px">
        Open on mobile →
      </div>
    </div>
    <div style="background:#ffffff;border-radius:18px;padding:14px">
      <a href="${resolverUrl}">
        <div style="width:220px;max-width:100%">${svgForCode}</div>
      </a>
    </div>
  </div>
</div>`;

  const ad4 = `<div style="max-width:760px;border-radius:26px;overflow:hidden;border:1px solid rgba(0,0,0,.08);font-family:system-ui;background:linear-gradient(135deg,#f9fafb,#ffffff)">
  <div style="padding:22px;display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">
    <div style="min-width:240px">
      <div style="font-size:12px;letter-spacing:.14em;color:#6b7280">EVENT</div>
      <div style="font-size:28px;font-weight:750;line-height:1.1;margin-top:6px;color:#111827">Scan for details</div>
      <div style="margin-top:10px;color:#6b7280">Schedule • location • updates</div>
    </div>
    <div style="background:#ffffff;border-radius:18px;padding:14px;border:1px solid rgba(0,0,0,.06)">
      <a href="${resolverUrl}">
        <div style="width:220px;max-width:100%">${svgForCode}</div>
      </a>
    </div>
  </div>
</div>`;

  function codePreview(full: string, maxLines: number) {
    const lines = full.split("\n");
    const shown = lines.slice(0, maxLines).join("\n");
    const more = lines.length > maxLines;
    return { shown, more };
  }

  const embedPrev = codePreview(embedCode, 7);
  const p1 = codePreview(ad1, 8);
  const p2 = codePreview(ad2, 8);
  const p3 = codePreview(ad3, 8);
  const p4 = codePreview(ad4, 8);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EYOCODE Kit — ${escapeHtml(eyocodeId)}</title>
  <style>
    :root{
      --bg:#ffffff;
      --panel:#ffffff;
      --text:#0f172a;
      --muted:#64748b;
      --border:rgba(15, 23, 42, .10);
      --shadow:0 10px 28px rgba(2,6,23,.08);
      --radius:18px;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      --sans: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
      --chip:#f1f5f9;
      --chipBorder:rgba(15,23,42,.10);
      --codeBg:#0b1220;
      --codeText:#e5e7eb;
    }
    *{box-sizing:border-box}
    body{
      margin:0;
      font-family:var(--sans);
      color:var(--text);
      background:
        radial-gradient(1100px 520px at 10% 0%, rgba(99,102,241,.12), transparent 60%),
        radial-gradient(900px 520px at 90% 10%, rgba(16,185,129,.10), transparent 55%),
        var(--bg);
    }
    .wrap{max-width:1120px;margin:0 auto;padding:28px 18px 60px}
    header{
      display:flex;gap:18px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;
      padding:18px;border:1px solid var(--border);border-radius:var(--radius);
      background:linear-gradient(180deg, rgba(255,255,255,1), rgba(255,255,255,.92));
      box-shadow:var(--shadow);
    }
    h1{margin:0;font-size:20px}
    .meta{margin-top:6px;color:var(--muted);font-size:13px;line-height:1.45;word-break:break-word}
    .pillrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    .pill{
      border:1px solid var(--chipBorder);border-radius:999px;padding:7px 10px;
      font-size:12px;color:var(--muted);background:var(--chip)
    }
    .pill b{color:var(--text)}
    .btnrow{display:flex;gap:10px;flex-wrap:wrap}
    .btn{
      appearance:none;border:1px solid var(--border);background:#fff;
      color:var(--text);padding:10px 12px;border-radius:12px;font-size:13px;cursor:pointer;
      box-shadow:0 6px 18px rgba(2,6,23,.06);
    }
    .btn:hover{border-color:rgba(15,23,42,.18);transform:translateY(-1px)}
    .grid{display:grid;grid-template-columns: 320px 1fr;gap:16px;margin-top:16px}
    @media (max-width: 980px){ .grid{grid-template-columns:1fr} }
    .card{
      border:1px solid var(--border);border-radius:var(--radius);
      background:var(--panel);box-shadow:var(--shadow);overflow:hidden
    }
    .hd{padding:14px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
    .bd{padding:16px}
    .hint{color:var(--muted);font-size:13px;line-height:1.5}
    .codeframe{border:1px solid var(--border);border-radius:16px;background:#ffffff;padding:12px;display:grid;place-items:center}
    .eyocode svg{width:100%;height:auto;display:block;max-width:420px}
    .tabs{display:flex;gap:8px;flex-wrap:wrap}
    .tab{
      border:1px solid var(--border);border-radius:999px;padding:8px 10px;background:#fff;
      color:var(--muted);font-size:13px;cursor:pointer
    }
    .tab.active{
      background:rgba(99,102,241,.10);
      border-color:rgba(99,102,241,.25);
      color:var(--text)
    }
    .panel{display:none}
    .panel.active{display:block}
    .stack{display:grid;gap:12px}
    .hero{
      border:1px solid rgba(15,23,42,.10);
      border-radius:18px;
      background:#fff;
      padding:14px;
      overflow:visible;
    }
    .heroInner{
      width:100%;
      max-width:820px;
      margin:0 auto;
    }
    .heroInner svg{
      width:100%;
      height:auto;
      display:block;
    }
    .bgRow{
      border:1px solid rgba(15,23,42,.10);
      border-radius:18px;
      background:#fff;
      padding:12px;
      overflow:visible;
    }
    .bgHdr{
      display:flex;
      justify-content:space-between;
      gap:10px;
      flex-wrap:wrap;
      margin-bottom:10px;
      color:var(--muted);
      font-size:12px;
      overflow-wrap:anywhere;
    }
    .bgPreview{
      border-radius:14px;
      border:1px dashed rgba(15,23,42,.18);
      padding:14px;
      overflow:visible;
      display:grid;
      place-items:center;
      min-height:220px;
    }
    .bgPreview > .plate{
      width:100%;
      max-width:420px;
    }
    .bgPreview svg{width:100%;height:auto;display:block}
    .bgWhite{background:#ffffff}
    .bgGray{background:#e6e6e6}
    .bgYellow{background:#ffd400}
    .bgDark{background:#0b0c10}
    .bgPhoto{
      background:
        linear-gradient(135deg, rgba(0,0,0,.35), rgba(0,0,0,.04)),
        radial-gradient(800px 300px at 20% 20%, rgba(255,255,255,.22), transparent 55%),
        radial-gradient(600px 350px at 80% 60%, rgba(99,102,241,.20), transparent 55%),
        #0a0b10;
    }
    .codebox{
      position:relative;
      border:1px solid rgba(15,23,42,.12);
      border-radius:14px;
      background:var(--codeBg);
      color:var(--codeText);
      padding:12px 12px 10px;
      font-family:var(--mono);
      font-size:12px;
      line-height:1.5;
      overflow:hidden;
      width:100%;
    }
    .codebox pre{
      margin:0;
      white-space:pre;
      overflow:auto;
      max-height:160px;
      width:100%;
    }
    .codebox.expanded pre{max-height:520px}
    .codebox .toprow{display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px;flex-wrap:wrap}
    .miniBtn{
      border:1px solid rgba(255,255,255,.14);
      background:rgba(255,255,255,.06);
      color:var(--codeText);
      border-radius:10px;
      padding:7px 9px;
      cursor:pointer;
      font-size:12px;
    }
    .miniBtn:hover{background:rgba(255,255,255,.10)}
    .divider{height:1px;background:rgba(15,23,42,.08);margin:12px 0}
    .adPreview{
      border:1px solid rgba(15,23,42,.10);
      border-radius:16px;
      background:#fff;
      padding:14px;
      box-shadow:0 10px 24px rgba(2,6,23,.06);
      overflow:auto;
    }
    footer{margin-top:18px;color:var(--muted);font-size:12px;text-align:center}
  </style>
</head>

<body>
  <div class="wrap">
    <header>
      <div>
        <h1>EYOCODE Kit</h1>
        <div class="meta">
          <div><b>ID:</b> <span style="font-family:var(--mono)">${escapeHtml(eyocodeId)}</span></div>
          <div><b>Resolver:</b> <span style="font-family:var(--mono)">${escapeHtml(resolverUrl)}</span></div>
          ${canonicalUrl ? `<div><b>Canonical:</b> <span style="font-family:var(--mono)">${escapeHtml(canonicalUrl)}</span></div>` : ``}
          <div><b>Geometry:</b> <span style="font-family:var(--mono)">${escapeHtml(geometry)}</span></div>
          <div><b>Generated:</b> <span style="font-family:var(--mono)">${escapeHtml(generatedAtIso)}</span></div>
        </div>
        <div class="pillrow">
          <span class="pill"><b>Format</b> SVG</span>
          <span class="pill"><b>Minimum</b> 200px</span>
          <span class="pill"><b>Tip</b> Keep quiet zone</span>
        </div>
      </div>

      <div class="btnrow">
        <button class="btn" id="btnCopyResolver">Copy resolver URL</button>
        <button class="btn" id="btnCopyId">Copy code ID</button>
        <button class="btn" id="btnCopySvg">Copy inline SVG</button>
      </div>
    </header>

    <div class="grid">
      <div class="card">
        <div class="hd">
          <div style="font-weight:650">Your EYOCODE</div>
          <div class="hint">Inline SVG preview</div>
        </div>
        <div class="bd">
          <div class="codeframe eyocode" id="eyocodeInline">
            ${svgForCode}
          </div>
          <div class="hint" style="margin-top:10px">
            Recommended: use SVG for web/print. For email/ad networks that block SVG, export PNG at 512px+.
          </div>
        </div>
      </div>

      <div class="card">
        <div class="hd">
          <div style="font-weight:650">Guide</div>
          <div class="tabs" id="tabs">
            <div class="tab active" data-panel="pSizes">Sizes</div>
            <div class="tab" data-panel="pBackgrounds">Backgrounds</div>
            <div class="tab" data-panel="pEmbed">Embed Code</div>
            <div class="tab" data-panel="pAds">Ads & Coupons</div>
          </div>
        </div>
        <div class="bd">

          <div class="panel active" id="pSizes">
            <div class="hint" style="margin-bottom:12px">
              One “hero” size preview that flexes to fill the content area. (Minimum recommended size is <b>200px</b>.)
            </div>
            <div class="hero">
              <div class="heroInner" id="heroSize"></div>
            </div>
            <div class="hint" style="margin-top:12px">
              Print: start at <b>1 inch</b> minimum for most camera scans. Matte finishes usually scan best.
            </div>
          </div>

          <div class="panel" id="pBackgrounds">
            <div class="hint" style="margin-bottom:12px">
              Online, we recommend the <b>white-background SVG</b> for the most consistent results.
              Transparent SVGs can work on <b>clean, light, solid colors</b> too (for example, a bright yellow shirt) as long as contrast stays strong.
            </div>

            <div class="stack">
              <div class="bgRow">
                <div class="bgHdr"><span>White (recommended online)</span><span>#fff</span></div>
                <div class="bgPreview bgWhite"><div class="plate">${svgForCode}</div></div>
              </div>

              <div class="bgRow">
                <div class="bgHdr"><span>Soft gray</span><span>#e6e6e6</span></div>
                <div class="bgPreview bgGray"><div class="plate">${svgForCode}</div></div>
              </div>

              <div class="bgRow">
                <div class="bgHdr"><span>Bright yellow (transparent can work)</span><span>#ffd400</span></div>
                <div class="bgPreview bgYellow"><div class="plate">${svgForCode}</div></div>
              </div>

              <div class="bgRow">
                <div class="bgHdr"><span>Dark UI (use a white plate)</span><span>plate required</span></div>
                <div class="bgPreview bgDark">
                  <div class="plate" style="background:#fff;border-radius:16px;padding:12px;border:1px solid rgba(0,0,0,.10)">
                    ${svgForCode}
                  </div>
                </div>
              </div>

              <div class="bgRow">
                <div class="bgHdr"><span>Photo/gradient (plate required)</span><span>best practice</span></div>
                <div class="bgPreview bgPhoto">
                  <div class="plate" style="background:#fff;border-radius:16px;padding:12px;border:1px solid rgba(0,0,0,.10)">
                    ${svgForCode}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="panel" id="pEmbed">
            <div class="hint" style="margin-bottom:12px">Copy-paste snippet (defaults to full container width).</div>

            <div class="codebox" data-copy data-full="${escapeHtmlAttr(embedCode)}">
              <div class="toprow">
                <button class="miniBtn" data-action="copy">Copy</button>
                <button class="miniBtn" data-action="toggle">Expand</button>
              </div>
<pre>${escapeHtml(embedPrev.shown)}${embedPrev.more ? "\n…" : ""}</pre>
            </div>

            <div class="hint" style="margin-top:10px">
              If you prefer file-based embeds, save <code>code.svg</code> and reference it via <code>&lt;img src="/path/code.svg"&gt;</code>.
            </div>
          </div>

          <div class="panel" id="pAds">
            <div class="hint" style="margin-bottom:12px">
              Scan-friendly layouts with universally appealing text. Each example shows a live preview + compact code (expandable).
            </div>

            <div class="hint" style="font-weight:650;color:#0f172a;margin-bottom:8px">Offer Card</div>
            <div class="adPreview">${ad1}</div>
            <div style="height:10px"></div>
            <div class="codebox" data-copy data-full="${escapeHtmlAttr(ad1)}">
              <div class="toprow">
                <button class="miniBtn" data-action="copy">Copy</button>
                <button class="miniBtn" data-action="toggle">Expand</button>
              </div>
<pre>${escapeHtml(p1.shown)}${p1.more ? "\n…" : ""}</pre>
            </div>

            <div class="divider"></div>

            <div class="hint" style="font-weight:650;color:#0f172a;margin-bottom:8px">Product / Info Panel</div>
            <div class="adPreview">${ad2}</div>
            <div style="height:10px"></div>
            <div class="codebox" data-copy data-full="${escapeHtmlAttr(ad2)}">
              <div class="toprow">
                <button class="miniBtn" data-action="copy">Copy</button>
                <button class="miniBtn" data-action="toggle">Expand</button>
              </div>
<pre>${escapeHtml(p2.shown)}${p2.more ? "\n…" : ""}</pre>
            </div>

            <div class="divider"></div>

            <div class="hint" style="font-weight:650;color:#0f172a;margin-bottom:8px">Join / Signup</div>
            <div class="adPreview">${ad3}</div>
            <div style="height:10px"></div>
            <div class="codebox" data-copy data-full="${escapeHtmlAttr(ad3)}">
              <div class="toprow">
                <button class="miniBtn" data-action="copy">Copy</button>
                <button class="miniBtn" data-action="toggle">Expand</button>
              </div>
<pre>${escapeHtml(p3.shown)}${p3.more ? "\n…" : ""}</pre>
            </div>

            <div class="divider"></div>

            <div class="hint" style="font-weight:650;color:#0f172a;margin-bottom:8px">Event / Details</div>
            <div class="adPreview">${ad4}</div>
            <div style="height:10px"></div>
            <div class="codebox" data-copy data-full="${escapeHtmlAttr(ad4)}">
              <div class="toprow">
                <button class="miniBtn" data-action="copy">Copy</button>
                <button class="miniBtn" data-action="toggle">Expand</button>
              </div>
<pre>${escapeHtml(p4.shown)}${p4.more ? "\n…" : ""}</pre>
            </div>
          </div>

        </div>
      </div>
    </div>

    <footer>
      Generated by EYOCODE • Keep the code unobstructed • Minimum recommended size: 200px
    </footer>
  </div>

  <script>
    // tabs
    (function(){
      const tabs = document.querySelectorAll(".tab");
      const panels = document.querySelectorAll(".panel");
      tabs.forEach(t => t.addEventListener("click", () => {
        tabs.forEach(x => x.classList.remove("active"));
        panels.forEach(p => p.classList.remove("active"));
        t.classList.add("active");
        document.getElementById(t.dataset.panel).classList.add("active");
      }));
    })();

    // Sizes: one flexible hero that fills the content area
    (function(){
      const hero = document.getElementById("heroSize");
      const svg = document.getElementById("eyocodeInline").innerHTML.trim();
      hero.innerHTML = svg;
    })();

    async function copyText(txt){
      try { await navigator.clipboard.writeText(txt); return true; }
      catch {
        const ta = document.createElement("textarea");
        ta.value = txt; document.body.appendChild(ta); ta.select();
        const ok = document.execCommand("copy"); ta.remove(); return ok;
      }
    }

    document.getElementById("btnCopyResolver").addEventListener("click", async () => {
      await copyText(${JSON.stringify(resolverUrl)});
      alert("Copied resolver URL");
    });
    document.getElementById("btnCopyId").addEventListener("click", async () => {
      await copyText(${JSON.stringify(eyocodeId)});
      alert("Copied code ID");
    });
    document.getElementById("btnCopySvg").addEventListener("click", async () => {
      const svg = document.getElementById("eyocodeInline").innerHTML.trim();
      await copyText(svg);
      alert("Copied inline SVG");
    });

    // compact codebox actions: copy / expand
    document.querySelectorAll(".codebox[data-copy]").forEach(box => {
      const fullEsc = box.getAttribute("data-full") || "";
      const btnCopy = box.querySelector('[data-action="copy"]');
      const btnToggle = box.querySelector('[data-action="toggle"]');
      const pre = box.querySelector("pre");

      function decodeHtmlEscaped(s){
        const ta = document.createElement("textarea");
        ta.innerHTML = s;
        return ta.value;
      }

      btnCopy && btnCopy.addEventListener("click", async () => {
        const decoded = decodeHtmlEscaped(fullEsc);
        await copyText(decoded);
        btnCopy.textContent = "Copied";
        setTimeout(()=>btnCopy.textContent="Copy", 900);
      });

      btnToggle && btnToggle.addEventListener("click", () => {
        const expanded = box.classList.toggle("expanded");
        btnToggle.textContent = expanded ? "Collapse" : "Expand";
        if (expanded && pre) pre.textContent = decodeHtmlEscaped(fullEsc);
      });
    });
  </script>
</body>
</html>`;
}
