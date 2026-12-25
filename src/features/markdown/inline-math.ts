import type MarkdownIt from "markdown-it";
import katex from "katex";

export function inlineMath(md: InstanceType<typeof MarkdownIt>) {
  md.inline.ruler.before("escape", "inline_math", (state, silent) => {
    const { src, pos, posMax } = state;
    if (!src.startsWith("$$", pos)) return false;
    for (let end = pos + 2; end + 1 < posMax; end++) {
      if (src[end] === "\\") {
        end++;
        continue;
      }
      if (!src.startsWith("$$", end)) continue;
      const formula = src.slice(pos + 2, end).trim();
      if (!formula) return false;
      if (!silent) state.push("inline_math", "math", 0).content = formula;
      state.pos = end + 2;
      return true;
    }
    return false;
  });
  md.renderer.rules.inline_math = (tokens, index) =>
    katex.renderToString(tokens[index].content, {
      displayMode: false,
      throwOnError: false,
      trust: false,
    });
}
