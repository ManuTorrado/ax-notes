import { html, css } from "lit";
import { LocalizedElement, msg } from "../../i18n";

const symbols = `
∞ infty infinito infinity
∑ sum suma sumatoria
∫ int integral
x̂ hat{} acento sombrero circunflejo
x̂ŷ widehat{} acento sombrero ancho
x⃗ vec{} acento vector flecha
x̄ bar{} acento barra
x̅ overline{} barra superior
x̲ underline{} subrayado
x̃ tilde{} acento virgulilla
x̃ỹ widetilde{} acento tilde ancha
ẋ dot{} acento punto derivada
ẍ ddot{} acento doble punto derivada
x́ acute{} acento agudo
x̀ grave{} acento grave
x̌ check{} acento carón
x̆ breve{} acento breve
√ sqrt{} raíz cuadrada square root
± pm más menos plus minus
× times multiplicación producto cruz
÷ div división
· cdot punto producto
≠ neq distinto desigual not equal
≈ approx aproximado
≤ leq menor igual less equal
≥ geq mayor igual greater equal
∂ partial parcial derivada
∇ nabla gradiente
∏ prod producto
∬ iint integral doble
∭ iiint integral triple
∮ oint integral cerrada contorno
∓ mp menos más
∝ propto proporcional
≡ equiv equivalente
≅ cong congruente
∼ sim similar
≪ ll mucho menor
≫ gg mucho mayor
∈ in pertenece elemento member
∉ notin no pertenece
∅ emptyset conjunto vacío
∪ cup unión conjuntos
∩ cap intersección conjuntos
⊂ subset subconjunto
⊆ subseteq subconjunto igual
⊃ supset superconjunto
⊇ supseteq superconjunto igual
∖ setminus diferencia conjuntos
∀ forall para todo universal
∃ exists existe
∄ nexists no existe
¬ neg negación
∧ land conjunción and
∨ lor disyunción or
⊕ oplus suma directa
⊗ otimes producto tensorial
⊥ perp perpendicular
∥ parallel paralelo
∠ angle ángulo
△ triangle triángulo
° circ grados círculo
… ldots puntos suspensivos
⋯ cdots puntos centrados
→ rightarrow flecha derecha
← leftarrow flecha izquierda
↔ leftrightarrow flecha doble
↑ uparrow flecha arriba
↓ downarrow flecha abajo
⇒ Rightarrow flecha implica
⇐ Leftarrow flecha implica
⇔ Leftrightarrow flecha equivalencia si y solo si
↦ mapsto flecha aplicación
ℕ mathbb{N} naturales
ℤ mathbb{Z} enteros integers
ℚ mathbb{Q} racionales
ℝ mathbb{R} reales
ℂ mathbb{C} complejos
α alpha alfa
β beta
γ gamma
δ delta
ε varepsilon épsilon
ϵ epsilon
ζ zeta
η eta
θ theta teta
ι iota
κ kappa
λ lambda
μ mu mi
ν nu
ξ xi
π pi
ρ rho ro
σ sigma
τ tau
υ upsilon ípsilon
ϕ phi fi
φ varphi fi
χ chi ji
ψ psi
ω omega
Γ Gamma
Δ Delta
Θ Theta
Λ Lambda
Ξ Xi
Π Pi
Σ Sigma
Υ Upsilon
Φ Phi
Ψ Psi
Ω Omega
`
  .trim()
  .split("\n")
  .map((line) => {
    const [glyph, template] = line.split(" ");
    const name = template.replace(/\{\}$/, "");
    const takesArgument = template !== name;
    return {
      glyph,
      takesArgument,
      command: "\\" + name,
      keywords: normalize(line + (/[Α-ω]/.test(glyph) ? " griega greek" : "")),
    };
  });
type SymbolEntry = (typeof symbols)[number];

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

class SymbolsDialog extends LocalizedElement {
  private field?: HTMLTextAreaElement;
  private start = 0;
  private end = 0;
  private query = "";
  private fallback = "";
  private get dialog() {
    return this.renderRoot.querySelector("dialog")!;
  }

  private open() {
    const active = document.activeElement;
    this.field =
      active instanceof HTMLTextAreaElement && active.matches(".block textarea")
        ? active
        : undefined;
    this.start = this.field?.selectionStart ?? 0;
    this.end = this.field?.selectionEnd ?? 0;
    this.query = this.fallback = "";
    this.requestUpdate();
    this.dialog.showModal();
  }

  private async choose({ command, takesArgument }: SymbolEntry) {
    const field = this.field;
    const selected = field?.value.slice(this.start, this.end) ?? "";
    const token = takesArgument ? command + "{" + selected + "}" : command;
    if (!field) {
      try {
        await navigator.clipboard.writeText(token);
      } catch {
        this.fallback = token;
        this.requestUpdate();
        return;
      }
      this.dialog.close();
      return;
    }
    const before = field.value.slice(0, this.start);
    const after = field.value.slice(this.end);
    const math =
      field.closest(".math") ||
      (before.split("$$").length % 2 === 0 && after.includes("$$"));
    const value = math
      ? token + (/[a-z]$/i.test(token) && /^[a-z]/i.test(after) ? " " : "")
      : "$$" + token + "$$";
    this.dialog.close();
    field.focus();
    field.setRangeText(value, this.start, this.end, "end");
    if (takesArgument && !selected) {
      const pos = before.length + value.indexOf("{") + 1;
      field.setSelectionRange(pos, pos);
    }
    field.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: value,
      }),
    );
  }

  render() {
    const query = this.query.trim().replace(/^\\/, "");
    const terms = normalize(query).split(/\s+/);
    const results = symbols
      .filter((s) => terms.every((t) => s.keywords.includes(t)))
      .sort(
        (a, b) =>
          Number(b.command.slice(1) === query || b.glyph === query) -
          Number(a.command.slice(1) === query || a.glyph === query),
      );
    return html`<button
        class="trigger"
        title=${msg("LaTeX symbols")}
        aria-label=${msg("LaTeX symbols")}
        @mousedown=${(e: MouseEvent) => e.preventDefault()}
        @click=${(e: Event) => {
          e.stopPropagation();
          this.open();
        }}
      >
        Σ
      </button>
      <dialog
        aria-labelledby="heading"
        @click=${(e: Event) => e.stopPropagation()}
        @keydown=${(e: Event) => e.stopPropagation()}
      >
        <div>
          <strong id="heading">${msg("LaTeX symbols")}</strong>
          <button
            aria-label=${msg("Close")}
            @click=${() => this.dialog.close()}
          >
            ×
          </button>
        </div>
        <input
          autofocus
          type="search"
          placeholder=${msg("Search by name, symbol or command")}
          .value=${this.query}
          @input=${(e: InputEvent) => {
            this.query = (e.target as HTMLInputElement).value;
            this.fallback = "";
            this.requestUpdate();
          }}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === "Enter" && !e.isComposing && results.length) {
              e.preventDefault();
              this.choose(results[0]);
            }
          }}
        />
        <p>
          ${this.fallback ? html`${msg("Select the command to copy it")} <code>${this.fallback}</code>` : this.field ? msg("Insert at cursor") : msg("Copy command")}
        </p>
        <article>
          ${results.length ? results.map((s) => html`<button @click=${() => this.choose(s)}><b>${s.glyph}</b><code>${s.command}</code></button>`) : msg("No symbols found")}
        </article>
      </dialog>`;
  }
  static styles = css`
    button,
    input,
    dialog {
      color: var(--text);
      font: 14px system-ui;
      border-radius: 8px;
    }
    button {
      cursor: pointer;
      background: none;
      border: none;
      padding: 6px;
    }
    button:hover,
    button:focus-visible {
      background: var(--highlight);
      color: var(--accent);
    }
    .trigger,
    div button {
      font-size: 20px;
      color: var(--muted);
      padding: 4px 10px;
    }
    dialog {
      width: min(540px, 85vw);
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 18px;
      box-shadow: 0 12px 48px #0003;
    }
    dialog::backdrop {
      background: #10182855;
    }
    div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      font-size: 17px;
    }
    input {
      background: var(--background);
      border: 1px solid var(--border);
      width: 100%;
      padding: 10px;
      outline-color: var(--accent);
    }
    p,
    code {
      color: var(--muted);
      font-size: 12px;
    }
    article {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      height: min(390px, 50vh);
      overflow: auto;
      align-content: start;
      gap: 5px;
    }
    article button {
      display: grid;
      gap: 4px;
      border: 1px solid var(--border);
    }
    b {
      font: 26px serif;
    }
  `;
}
customElements.define("ax-symbols", SymbolsDialog);
