import { css } from "lit";
export const styles = css`
  dialog {
    width: min(460px, 90vw);
    background: var(--background);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 22px;
    overflow-wrap: anywhere;
  }
  dialog::backdrop {
    background: #0006;
  }
  dialog pre {
    max-height: 42vh;
    overflow: auto;
    white-space: pre-wrap;
    font: inherit;
    background: var(--highlight);
    border-radius: 8px;
    padding: 12px;
    unicode-bidi: plaintext;
  }

  :host {
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 30;
    display: grid;
    justify-items: end;
    gap: 12px;
    font: 14px/1.5 system-ui;
    color: var(--text);
  }
  * {
    box-sizing: border-box;
  }
  button,
  select,
  textarea {
    font: inherit;
    color: inherit;
    background: transparent;
    border: 0;
  }
  button,
  select {
    cursor: pointer;
    border-radius: 9px;
    padding: 8px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  button:hover,
  select,
  option {
    background: var(--highlight);
    color: var(--accent);
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  button.primary {
    background: var(--accent);
    color: var(--background);
  }
  .bubble {
    width: 52px;
    height: 52px;
    justify-content: center;
    border-radius: 50%;
    box-shadow: 0 4px 16px #0003;
  }
  section {
    width: min(400px, 100vw - 40px);
    height: min(570px, 100dvh - 108px);
    display: flex;
    flex-direction: column;
    background: var(--background);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: 0 12px 45px #0002;
    overflow: hidden;
  }
  header,
  footer,
  .row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  header {
    padding: 12px;
    border-bottom: 1px solid var(--border);
  }
  select,
  footer button:first-child {
    margin-right: auto;
  }
  main {
    flex: 1;
    overflow: auto;
    padding: 16px;
    overscroll-behavior: contain;
  }
  .question,
  output {
    display: block;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .question {
    margin: 0 0 14px auto;
    background: var(--highlight);
    padding: 10px 14px;
    max-width: 88%;
    width: fit-content;
    border-radius: 14px 14px 3px 14px;
  }
  main button {
    font-size: 12px;
    color: var(--accent);
    margin-bottom: 14px;
  }
  .row button:first-child {
    flex: 1;
    min-width: 0;
    display: block;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }
  form {
    padding: 12px;
    border-top: 1px solid var(--border);
  }
  textarea {
    width: 100%;
    resize: none;
    padding: 6px;
  }
  small {
    display: block;
    color: var(--muted);
    margin: 6px;
  }
  [role="alert"] {
    color: var(--danger);
    padding: 8px;
  }
`;
