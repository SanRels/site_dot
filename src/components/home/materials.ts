import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
} from "three";

type Draw = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

function paint(width: number, height: number, draw: Draw) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const ctx = element.getContext("2d");
  if (!ctx) throw Error("Нет контекста для текстур студии");
  draw(ctx, width, height);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Local softboxes: a cool panoramic window, ceiling diffuser and reading lamp.
// No HDRI request, texture loading race or material swaps once the lid opens.
export function studioLight() {
  const env = paint(512, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#babed4");
    sky.addColorStop(0.47, "#434250");
    sky.addColorStop(0.51, "#161624");
    sky.addColorStop(1, "#3a2a27");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#9fa7da";
    for (let x = 26; x < 220; x += 54) ctx.fillRect(x, 58, 52, 70);
    ctx.fillStyle = "#ffdaac";
    ctx.fillRect(453, 61, 43, 69);
    ctx.fillStyle = "#f4f3fc";
    ctx.fillRect(250, 13, 135, 57);
    ctx.fillRect(233, 136, 200, 8);
  });
  env.mapping = EquirectangularReflectionMapping;
  return env;
}

export function codeDisplay() {
  return paint(1440, 864, (ctx, w, h) => {
    ctx.fillStyle = "#0c0d19";
    ctx.fillRect(0, 0, w, h);
    const bar = ctx.createLinearGradient(0, 0, w, 0);
    bar.addColorStop(0, "#201d36");
    bar.addColorStop(0.7, "#272249");
    bar.addColorStop(1, "#6645a7");
    ctx.fillStyle = bar;
    ctx.fillRect(0, 0, w, 85);
    ctx.fillStyle = "#ede6ff";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("‹/›   Dev Academy", 42, 57);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ["#cbc7fc", "#c5eaff", "#f6ca92"][i];
      ctx.beginPath();
      ctx.arc(1302 + i * 41, 43, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#131424";
    ctx.fillRect(0, 85, 290, h);
    ctx.fillStyle = "#292342";
    ctx.fillRect(0, 257, 290, 65);
    ctx.fillRect(290, 85, 270, 75);
    ctx.fillStyle = "#af92ff";
    ctx.fillRect(291, 85, 266, 5);
    ctx.font = "bold 31px sans-serif";
    ctx.fillStyle = "#b9b9cf";
    ctx.fillText("ПРОЕКТ", 27, 149);
    ctx.fillText("⌄  src", 29, 232);
    ctx.fillStyle = "#cec2ff";
    ctx.fillText("  ◈  main.cpp", 36, 302);
    ctx.fillText("  ◈  main.cpp   ×", 300, 137);
    const blue = "#7addf8",
      violet = "#bf96ff",
      cream = "#ffe4a9",
      white = "#e9eaff";
    const code = [
      [
        [violet, "#include "],
        [cream, "<iostream>"],
      ],
      [],
      [
        [blue, "int "],
        [cream, "main"],
        [white, "() {"],
      ],
      [
        [blue, "  std"],
        [white, "::cout <<"],
      ],
      [
        [cream, '    "Привет, мир!\\n"'],
        [white, ";"],
      ],
      [
        [violet, "  return "],
        [blue, "0"],
        [white, ";"],
      ],
      [[white, "}"]],
    ];
    ctx.font = "bold 51px monospace";
    code.forEach((line, i) => {
      const y = 247 + i * 78;
      ctx.fillStyle = "#60637d";
      ctx.fillText(String(i + 1), 335, y);
      let x = 407;
      for (const [color, text] of line) {
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        x += ctx.measureText(text).width;
      }
    });
    const sheen = ctx.createLinearGradient(600, 830, 1080, 0);
    sheen.addColorStop(0, "#23253500");
    sheen.addColorStop(1, "#6e64a124");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  });
}

export const keys = [
  "esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ●",
  "± 1 2 3 4 5 6 7 8 9 0 - = ⌫:1.75",
  "⇥:1.5 Q W E R T Y U I O P [ ] \\",
  "⇪:1.9 A S D F G H J K L ; ' ↵:2",
  "⇧:2.4 Z X C V B N M , . / ⇧:2.4",
  "fn ctrl alt ⊞:1.35 _:5.5 ⊞ alt ← ↕ →",
].flatMap((line, row) => {
  const items = line.split(" ").map((label) => {
    const [legend, width = "1"] = label.split(":");
    return { legend, width: Number(width) };
  });
  const unit = 3.11 / items.reduce((x, item) => x + item.width, 0);
  let edge = -1.555;
  return items.map(({ legend, width }) => {
    const x = edge + (unit * width) / 2;
    edge += unit * width;
    return { legend, x, z: -0.835 + row * 0.188, w: unit * width - 0.024 };
  });
});

export function keyboardTexture() {
  return paint(1536, 560, (ctx, w, h) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 29px sans-serif";
    ctx.fillStyle = "#eef0ff";
    for (const { legend, x, z } of keys) {
      if (legend !== "_")
        ctx.fillText(
          legend,
          w * (0.5 + x / 3.11),
          h * (0.5 + (z + 0.365) / 1.128),
        );
    }
  });
}

export function deskShadow() {
  return paint(640, 512, (ctx) => {
    // Layered penumbra, with the tighter occlusion directly below the chassis.
    ctx.fillStyle = "#060410";
    for (const [blur, opacity, dx, dy] of [
      [34, 0.76, -28, 5],
      [12, 0.92, -7, 0],
    ]) {
      ctx.filter = "blur(" + blur + "px)";
      ctx.globalAlpha = opacity;
      ctx.fillRect(100 + dx, 96 + dy, 440, 320);
    }
  });
}

export function badgeTexture(label: string, tint: string) {
  return paint(256, 256, (ctx, w, h) => {
    ctx.beginPath();
    ctx.roundRect(5, 5, w - 10, h - 10, 43);
    ctx.clip();
    const gloss = ctx.createLinearGradient(24, 0, 110, h);
    gloss.addColorStop(0, "#ffffff66");
    gloss.addColorStop(0.38, "#ffffff0a");
    gloss.addColorStop(0.6, "#08021223");
    gloss.addColorStop(1, "#05051388");
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ffffff8c";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.font =
      "bold " +
      (label.length < 3
        ? 110
        : label.length < 4
          ? 88
          : label.length < 5
            ? 66
            : 53) +
      "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fffaff";
    ctx.shadowColor = "#fff8ff99";
    ctx.shadowBlur = 12;
    ctx.fillText(label, 128, 132, 218);
  });
}
