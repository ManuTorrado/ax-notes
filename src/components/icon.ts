import { createElement, type IconNode } from "lucide";
export function icon(node: IconNode, size = 17) {
  return createElement(node, {
    width: size,
    height: size,
    "stroke-width": 1.8,
  });
}
