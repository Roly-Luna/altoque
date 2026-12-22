// Imagen del campeón para compartir (1080 × 1350, vertical). Se dibuja en el navegador: sin costo de servidor.
import type { TeamRow } from "@/server/tournaments";
import { shieldFor } from "./shields";
import type { StandingRow } from "./tournament";

const W = 1080;
const H = 1350;
const DISPLAY = '"Bricolage Grotesque Variable", "Plus Jakarta Sans Variable", system-ui, sans-serif';

function loadLogo(team: TeamRow): Promise<HTMLImageElement | null> {
  if (!team.logo_v) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // sin logo se dibuja su escudo
    img.src = `/api/logo/${team.id}?v=${team.logo_v}`;
  });
}

/** Escribe centrado y achica la letra hasta que entre; si aun así no entra, corta con «…». */
function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, min = 26) {
  let px = size;
  const font = () => (ctx.font = `800 ${px}px ${DISPLAY}`);
  font();
  while (px > min && ctx.measureText(text).width > max) {
    px -= 2;
    font();
  }
  let shown = text;
  while (shown.length > 1 && ctx.measureText(shown).width > max) shown = `${shown.replace(/…$/, "").slice(0, -1)}…`;
  ctx.fillText(shown, x, y);
}

function drawTeam(ctx: CanvasRenderingContext2D, team: TeamRow, logo: HTMLImageElement | null, cx: number, bottom: number, size: number) {
  if (logo) {
    const scale = size / Math.max(logo.width, logo.height);
    const [w, h] = [logo.width * scale, logo.height * scale];
    ctx.drawImage(logo, cx - w / 2, bottom - h, w, h);
    return;
  }
  const s = shieldFor(team.position, team.name);
  ctx.save();
  ctx.translate(cx - size / 2, bottom - size);
  ctx.scale(size / 48, size / 48);
  const path = new Path2D(s.path);
  ctx.fillStyle = s.color;
  ctx.fill(path);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.stroke(path);
  ctx.fillStyle = "#fff";
  ctx.font = `800 ${s.letters.length > 1 ? 16 : 20}px ${DISPLAY}`;
  ctx.textBaseline = "middle";
  ctx.fillText(s.letters, 24, 25);
  ctx.restore();
}

export async function championImage(tournament: string, rows: StandingRow<TeamRow>[]): Promise<Blob> {
  const [logos] = await Promise.all([Promise.all(rows.map((r) => loadLogo(r.team))), document.fonts?.load(`800 40px ${DISPLAY}`).catch(() => null)]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";

  const field = ctx.createLinearGradient(0, 0, 0, H);
  field.addColorStop(0, "#04331d");
  field.addColorStop(1, "#067a46");
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, W, H);

  // Rayos y resplandor detrás del campeón.
  const [cx, cy] = [W / 2, 560];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "rgb(255 214 74 / 0.13)";
  for (let i = 0; i < 18; i++) {
    ctx.rotate((Math.PI * 2) / 18);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-95, -1200);
    ctx.lineTo(95, -1200);
    ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 430);
  glow.addColorStop(0, "rgb(255 226 122 / 0.85)");
  glow.addColorStop(0.5, "rgb(255 206 60 / 0.28)");
  glow.addColorStop(1, "rgb(255 206 60 / 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Papel picado: siempre en el mismo lugar, fuera del centro.
  const colors = ["#ffd64a", "#c8f536", "#6fd0ff", "#ff9c93", "#ffffff"];
  for (let i = 0; i < 70; i++) {
    ctx.save();
    ctx.translate((i * 397) % W, (i * 211) % 820);
    ctx.rotate(i);
    ctx.fillStyle = colors[i % colors.length]!;
    ctx.globalAlpha = 0.75;
    ctx.fillRect(-7, -11, 14, 22);
    ctx.restore();
  }

  ctx.fillStyle = "#ffd64a";
  fitText(ctx, "🏆 CAMPEÓN", cx, 125, 900, 66);
  ctx.fillStyle = "#fff";
  fitText(ctx, tournament, cx, 195, 920, 46);

  const floor = 1215;
  const places = [
    { i: 1, x: 205, width: 300, top: 985, size: 170, medal: "🥈", colors: ["#e2e8f0", "#94a3b8"], ink: "#0f172a" },
    { i: 2, x: 875, width: 300, top: 1045, size: 150, medal: "🥉", colors: ["#e6a77a", "#a8622f"], ink: "#3b1c06" },
    { i: 0, x: cx, width: 350, top: 850, size: 400, medal: "🥇", colors: ["#ffe27a", "#e9a80f"], ink: "#4a3200" },
  ];
  for (const p of places) {
    const row = rows[p.i];
    if (!row) continue;
    const step = ctx.createLinearGradient(0, p.top, 0, floor);
    step.addColorStop(0, p.colors[0]!);
    step.addColorStop(1, p.colors[1]!);
    ctx.fillStyle = step;
    ctx.beginPath();
    ctx.roundRect(p.x - p.width / 2, p.top, p.width, floor - p.top, [28, 28, 0, 0]);
    ctx.fill();
    ctx.fillStyle = p.ink;
    ctx.font = `800 ${p.i === 0 ? 84 : 60}px ${DISPLAY}`;
    ctx.fillText(p.medal, p.x, p.top + (p.i === 0 ? 105 : 78));
    fitText(ctx, `${p.i + 1}.º puesto`, p.x, p.top + (p.i === 0 ? 170 : 125), p.width - 30, p.i === 0 ? 46 : 36);
    if (p.i === 0) fitText(ctx, `${row.points} puntos`, p.x, p.top + 225, p.width - 30, 36);

    ctx.save();
    ctx.shadowColor = p.i === 0 ? "rgb(255 220 90 / 1)" : "rgb(0 0 0 / 0.35)";
    ctx.shadowBlur = p.i === 0 ? 70 : 18;
    drawTeam(ctx, row.team, logos[p.i] ?? null, p.x, p.top - (p.i === 0 ? 105 : 75), p.size);
    ctx.restore();
    ctx.fillStyle = "#fff";
    fitText(ctx, row.team.name, p.x, p.top - (p.i === 0 ? 30 : 24), p.i === 0 ? 480 : 310, p.i === 0 ? 66 : 40);
  }

  ctx.fillStyle = "#032313";
  ctx.fillRect(0, floor, W, H - floor);
  ctx.fillStyle = "#c8f536";
  fitText(ctx, "Al Toque Deportes", cx, floor + 82, 900, 48);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sin imagen"))), "image/png"));
}
