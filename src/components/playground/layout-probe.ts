// The only program allowed inside a CSS assessment. No substitution from
// learner HTML, CSS, JavaScript or postMessage data. The caller supplies
// a fixed exercise document and a random nonce through makePreview.
export const layoutProbe = `{
  const stage=document.querySelector(".stage");
  const token=document.currentScript.nonce;
  function measure(el) {
    const r=el.getBoundingClientRect();
    const s=getComputedStyle(el);
    return {
      x:r.left, y:r.top, w:r.width, h:r.height,
      content:el.scrollWidth, inside:el.clientWidth,
      weight:parseFloat(s.fontWeight)||0,font:parseFloat(s.fontSize)||0, line:parseFloat(s.lineHeight)||0,
      pad:parseFloat(s.paddingLeft)||0, border:parseFloat(s.borderLeftWidth)||0,
      visible:s.visibility==="visible" && Number(s.opacity)>0 && s.display!=="none",
      color:s.color, display:s.display, box:s.boxSizing,
      wrap:s.flexWrap, overflow:s.overflowX
    };
  }
  if(stage && stage.children.length<=4) {
    parent.postMessage({
      channel:"academy-layout-v1", token, width:innerWidth,
      viewport:document.documentElement.clientWidth,
      page:document.documentElement.scrollWidth,
      boxes:[stage,...stage.children].map(measure)
    },"*");
  }
}`;

const dimensions = [
  "x",
  "y",
  "w",
  "h",
  "content",
  "inside",
  "font",
  "weight",
  "line",
  "pad",
  "border",
] as const;
const properties = ["color", "display", "box", "wrap", "overflow"] as const;
export type Box = Record<(typeof dimensions)[number], number> &
  Record<(typeof properties)[number], string> & { visible: boolean };
export type Layout = {
  viewport: number;
  page: number;
  width: number;
  boxes: Box[];
};

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
function validBox(value: unknown): value is Box {
  if (
    !record(value) ||
    Object.keys(value).length !== dimensions.length + properties.length + 1
  )
    return false;
  return (
    typeof value.visible === "boolean" &&
    dimensions.every(
      (key) =>
        typeof value[key] === "number" &&
        Number.isFinite(value[key]) &&
        Math.abs(value[key]) <= 1e7,
    ) &&
    properties.every(
      (key) => typeof value[key] === "string" && value[key].length <= 96,
    )
  );
}

export function readLayout(
  data: unknown,
  token: string,
  width: number,
  count: number,
): Layout | null {
  if (
    !record(data) ||
    Object.keys(data).length !== 6 ||
    data.channel !== "academy-layout-v1" ||
    data.token !== token ||
    data.width !== width ||
    typeof data.viewport !== "number" ||
    !Number.isSafeInteger(data.viewport) ||
    data.viewport < 1 ||
    data.viewport > width ||
    typeof data.page !== "number" ||
    !Number.isSafeInteger(data.page) ||
    data.page < 1 ||
    data.page > 1e7 ||
    !Array.isArray(data.boxes) ||
    data.boxes.length !== count + 1 ||
    data.boxes.length > 5 ||
    !Array.from(data.boxes).every(validBox)
  )
    return null;
  return { width, viewport: data.viewport, page: data.page, boxes: data.boxes };
}
