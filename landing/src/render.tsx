import { renderToStaticMarkup } from "react-dom/server";
import Landing from "./Landing";

export function render(): string {
  return renderToStaticMarkup(<Landing />);
}
