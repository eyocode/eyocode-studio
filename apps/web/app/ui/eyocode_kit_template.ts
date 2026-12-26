// apps/web/app/ui/eyocode_kit_template.ts

type EyocodeKitArgs = {
  eyocodeId: string;
  resolverUrl: string;
  canonicalUrl?: string;
  geometry: string;
  sizePx: number;
  svgInline: string;       // raw <svg ...>...</svg>
  generatedAtIso?: string; // optional
};

function escapeHtml(s: string) {
  // used only for code snippets, not for the rendered SVG
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildEyocodeKitHtml(args: EyocodeKitArgs): string {
  const {
    eyocodeId,
    resolverUrl,
    canonicalUrl = "",
    geometry,
    sizePx,
    svgInline,
    generatedAtIso = new Date().toISOString(),
  } = args;

  // Render SVG inline (actual preview), but show escaped SVG in copyable code blocks.
  const svgEscapedForCode = escapeHtml(svgInline.trim());

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>EYOCODE Kit — ${escapeHtml(eyocodeId)}</title>
  <style>
    :root{
      --bg:#0b0c10; --panel:#11131a; --text:#e9ecf1; --muted:#9aa3b2;
      --border:rgba(255,255,255,.10); --accent:#7c5cff; --shadow:0 14px 50px rgba(0,0,0,.45);
      --radius:18px;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
      --sans: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
    }
    *{box-sizing:border-box}
    body{
      margin:0;font-family:var(--sans);color:var(--text);
      background: radial-gradient(1000px 600px at 15% 0%, rgba(124,92,255,.25), transparent 60%),
                  radial-gradient(1000px 600px at 85% 10%, rgba(52,211,153,.18), transparent 55%),
                  var(--bg);
    }
    .wrap{max-width:1120px;margin:0 auto;padding:28px 18px 60px}
    header{
      display:flex;gap:18px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;
      padding:18px 18px;border:1px solid var(--border);border-radius:var(--radius);
      background:linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02));
      box-shadow:var(--shadow);
    }
    h1{margin:0;font-size:20px}
    .meta{margin-top:6px;color:var(--muted);font-size:13px;line-height:1.45}
    .pillrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
    .pill{border:1px solid var(--border);border-radius:999px;padding:7px 10px;font-size:12px;color:var(--muted);background:rgba(255,255,255,.03)}
    .pill b{color:var(--text)}
    .btnrow{display:flex;gap:10px;flex-wrap:wrap}
    .btn{
      appearance:none;border:1px solid var(--border);background:rgba(255,255,255,.04);
      color:var(--text);padding:10px 12px;border-radius:12px;font-size:13px;cursor:pointer;
    }
    .btn:hover{border-color:rgba(255,255,255,.22);background:rgba(255,255,255,.06)}
    .grid{display:grid;grid-template-columns: 320px 1fr;gap:16px;margin-top:16px}
    @media (max-width: 980px){ .grid{grid-template-columns:1fr} }
    .card{border:1px solid var(--border);border-radius:var(--radius);background:rgba(255,255,255,.03);box-shadow:var(--shadow);overflow:hidden}
    .hd{padding:14px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:10px}
    .bd{padding:16px}
    .hint{color:var(--muted);font-size:13px;line-height:1.5}
    .codeframe{border:1px solid var(--border);border-radius:16px;background:rgba(255,255,255,.02);padding:12px;display:grid;place-items:center}
    .eyocode svg{width:100%;height:auto;display:block;max-width:420px}
    .tabs{display:flex;gap:8px;flex-wrap:wrap}
    .tab{border:1px solid var(--border);border-radius:999px;padding:8px 10px;background:rgba(255,255,255,.03);color:var(--muted);font-size:13px;cursor:pointer}
    .tab.active{background:rgba(124,92,255,.18);border-color:rgba(124,92,255,.45);color:var(--text)}
    .panel{display:none}
    .panel.active{display:block}
    .sizes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
    @media (max-width: 980px){ .sizes{grid-template-columns:repeat(2,1fr)} }
    .sizecard{border:1px solid var(--border);border-radius:16px;background:rgba(255,255,255,.02);padding:10px}
    .lbl{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;color:var(--muted);font-size:12px}
    .preview{display:grid;place-items:center;border-radius:12px;border:1px dashed rgba(255,255,255,.14);padding:10px;min-height:140px;background:rgba(0,0,0,.22)}
    .preview.light{background:#ffffff;color:#111;border-color:rgba(0,0,0,.12)}
    .preview.gray{background:#e6e6e6;color:#111;border-color:rgba(0,0,0,.12)}
    .codebox{position:relative;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,.35);padding:12px;overflow:auto;font-family:var(--mono);font-size:12px;line-height:1.5}
    .copy{position:absolute;top:10px;right:10px;border:1px solid var(--border);background:rgba(255,255,255,.04);color:var(--text);border-radius:10px;padding:7px 9px;cursor:pointer;font-size:12px}
    .copy:hover{background:rgba(255,255,255,.07)}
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
          <span class="pill"><b>Size</b> ${sizePx}px</span>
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
            ${svgInline}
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
              Common sizes. For reliability, avoid ultra-tiny prints and keep padding (“quiet zone”).
            </div>
            <div class="sizes" id="sizeGrid"></div>
            <div class="hint" style="margin-top:12px">
              Print: start at <b>1 inch</b> minimum for most camera scans. Matte finishes usually scan best.
            </div>
          </div>

          <div class="panel" id="pBackgrounds">
            <div class="hint" style="margin-bottom:12px">
              Maintain clear contrast. On photos/gradients, place the code on a solid “plate.”
            </div>
            <div class="sizes">
              <div class="sizecard">
                <div class="lbl"><span>White</span><span>#fff</span></div>
                <div class="preview light">${svgInline}</div>
              </div>
              <div class="sizecard">
                <div class="lbl"><span>Soft gray</span><span>#e6e6e6</span></div>
                <div class="preview gray">${svgInline}</div>
              </div>
              <div class="sizecard">
                <div class="lbl"><span>Dark UI</span><span>plate recommended</span></div>
                <div class="preview">${svgInline}</div>
              </div>
              <div class="sizecard">
                <div class="lbl"><span>Photo/gradient</span><span>plate required</span></div>
                <div class="preview" style="background:
                  linear-gradient(135deg, rgba(0,0,0,.55), rgba(0,0,0,.10)),
                  radial-gradient(800px 300px at 20% 20%, rgba(255,255,255,.22), transparent 55%),
                  radial-gradient(600px 350px at 80% 60%, rgba(124,92,255,.22), transparent 55%),
                  #0a0b10;">${svgInline}</div>
              </div>
            </div>
          </div>

          <div class="panel" id="pEmbed">
            <div class="hint" style="margin-bottom:12px">Copy-paste snippets.</div>

            <div class="codebox" data-copy>
              <button class="copy">Copy</button>
<pre>&lt;a href="${escapeHtml(resolverUrl)}" aria-label="Open link from EYOCODE"&gt;
  &lt;span style="display:inline-block; width:180px; max-width:100%;"&gt;
    ${svgEscapedForCode}
  &lt;/span&gt;
&lt;/a&gt;</pre>
            </div>

            <div class="hint" style="margin-top:10px">
              If you prefer file-based embeds, save <code>code.svg</code> and reference it via <code>&lt;img src="/path/code.svg"&gt;</code>.
            </div>
          </div>

          <div class="panel" id="pAds">
            <div class="hint" style="margin-bottom:12px">
              Scan-friendly layouts. Use a white/gray plate over photography.
            </div>

            <div class="codebox" data-copy>
              <button class="copy">Copy</button>
<pre>&lt;div style="max-width:640px;padding:20px;border-radius:24px;
  background:linear-gradient(135deg,#0b0c10,#141827);color:#fff;
  border:1px solid rgba(255,255,255,.10);font-family:system-ui"&gt;

  &lt;div style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap"&gt;
    &lt;div&gt;
      &lt;div style="font-size:12px;letter-spacing:.12em;opacity:.7"&gt;PRIVATE OFFER&lt;/div&gt;
      &lt;div style="font-size:28px;font-weight:700;line-height:1.1;margin-top:6px"&gt;20% off your next visit&lt;/div&gt;
      &lt;div style="opacity:.75;margin-top:8px"&gt;Scan to redeem.&lt;/div&gt;
    &lt;/div&gt;

    &lt;div style="background:#fff;border-radius:18px;padding:14px;min-width:220px"&gt;
      &lt;a href="${escapeHtml(resolverUrl)}"&gt;
        &lt;div style="width:200px"&gt;${svgEscapedForCode}&lt;/div&gt;
      &lt;/a&gt;
      &lt;div style="font-size:11px;color:#111;opacity:.65;margin-top:8px;text-align:center"&gt;eyocode.org&lt;/div&gt;
    &lt;/div&gt;
  &lt;/div&gt;
&lt;/div&gt;</pre>
            </div>
          </div>

        </div>
      </div>
    </div>

    <footer>
      Generated by EYOCODE • Keep the code unobstructed • Test real devices before print runs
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

    // size previews
    (function(){
      const sizes = [
        {label:"64px", px:64},
        {label:"96px", px:96},
        {label:"128px", px:128},
        {label:"160px", px:160},
        {label:"200px", px:200},
        {label:"240px", px:240},
        {label:"320px", px:320},
        {label:"420px", px:420},
      ];
      const grid = document.getElementById("sizeGrid");
      const svg = document.getElementById("eyocodeInline").innerHTML.trim();
      sizes.forEach(s => {
        const el = document.createElement("div");
        el.className = "sizecard";
        el.innerHTML = \`
          <div class="lbl"><span>\${s.label}</span><span style="font-family:var(--mono)">\${s.px}px</span></div>
          <div class="preview light"><div style="width:\${s.px}px;max-width:100%">\${svg}</div></div>
        \`;
        grid.appendChild(el);
      });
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

    document.querySelectorAll(".codebox[data-copy]").forEach(box => {
      const btn = box.querySelector(".copy");
      btn.addEventListener("click", async () => {
        const pre = box.querySelector("pre");
        const text = pre ? pre.innerText : box.innerText;
        await copyText(text);
        btn.textContent = "Copied";
        setTimeout(()=>btn.textContent="Copy", 900);
      });
    });
  </script>
</body>
</html>`;
}
