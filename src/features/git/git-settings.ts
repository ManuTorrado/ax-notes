import { LocalizedElement, msg, localizeError } from "../../i18n";
import { html, css } from "lit";
import { GitBranch, RefreshCw } from "lucide";
import { icon } from "../../components/icon";
import { desktop, lastRemote, syncGit } from "../../os/git";
class GitSettings extends LocalizedElement {
  private busy = false;
  private message = "";
  private error = false;
  static styles = css`
    :host {
      display: block;
      padding: 16px;
      background: var(--surface);
      border-radius: 12px;
    }
    label,
    button {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
    }
    input {
      width: 100%;
      box-sizing: border-box;
      font: inherit;
      padding: 10px;
      border: 1px solid var(--border);
      border-radius: 7px;
      margin-top: 10px;
    }
    button {
      background: var(--accent);
      color: var(--background);
      border: none;
      border-radius: 8px;
      padding: 10px 14px;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.6;
    }
    p {
      font-size: 13px;
      color: var(--muted);
      line-height: 1.5;
    }
    [role="alert"] {
      color: var(--danger);
    }
    [role="status"] {
      color: var(--accent);
    }
  `;
  private async sync(e: SubmitEvent) {
    e.preventDefault();
    if (this.busy) return;
    const remote = this.renderRoot.querySelector("input")!.value.trim();
    if (!remote) return;
    this.busy = true;
    this.message = "";
    this.requestUpdate();
    const notify = (name: string, detail: unknown) =>
      this.dispatchEvent(
        new CustomEvent(name, { detail, bubbles: true, composed: true }),
      );
    notify("git-busy", true);
    try {
      const { pages, conflicts } = await syncGit(remote);
      notify("notes-synced", pages);
      this.error = false;
      this.message = msg(
        "Sync complete. Pages: {pages}. Conflicts: {conflicts}.",
        { pages: pages.length, conflicts },
      );
    } catch (err) {
      this.error = true;
      this.message = localizeError(err);
    } finally {
      this.busy = false;
      notify("git-busy", false);
      this.requestUpdate();
    }
  }
  render() {
    if (!desktop)
      return html`<p>
        ${msg("To sync with Git, install this plugin in Ax Notes for desktop.")}
      </p>`;
    return html`<form @submit=${this.sync}>
      <label for="remote">${icon(GitBranch)}${msg("Git repository")}</label>
      <input
        required
        id="remote"
        spellcheck="false"
        autocomplete="off"
        .value=${lastRemote()}
        ?disabled=${this.busy}
        placeholder="git@github.com:user/notes.git"
      />
      <p>
        ${msg("Use a trusted private repository. Sync downloads changes and pushes all notes in plain text to the ax-notes branch. Conflicting versions are saved as copies.")}
      </p>
      <p>
        ${msg("Enter an HTTPS URL, SSH URL or absolute path. Git uses your device credentials. Keep tokens out of the URL.")}
      </p>
      <button ?disabled=${this.busy}>
        ${icon(RefreshCw)}${this.busy ? msg("Syncing…") : msg("Sync now")}
      </button>
      ${this.message ? html`<p role=${this.error ? "alert" : "status"}>${this.message}</p>` : ""}
    </form>`;
  }
}
customElements.define("ax-git-settings", GitSettings);
