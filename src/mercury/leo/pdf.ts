import type { Chat } from "./types";

/** Strip characters Helvetica (WinAnsi) can't draw and escape PDF string syntax. */
function clean(s: string) {
  return s
    .replace(/[—–]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrap(text: string, max: number) {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    let line = "";
    for (const w of raw.split(" ")) {
      if ((line + " " + w).trim().length > max) {
        out.push(line);
        line = w;
      } else line = (line ? line + " " : "") + w;
    }
    out.push(line);
  }
  return out;
}

/** A small text-only PDF of the conversation, no dependencies. */
export function chatToPdf(chat: Chat): Blob {
  const lines: { t: string; size: number; bold?: boolean }[] = [{ t: chat.title, size: 18, bold: true }, { t: "", size: 8 }];
  for (const m of chat.messages) {
    if (m.role === "user") {
      lines.push({ t: "You", size: 10, bold: true });
      wrap(m.text, 92).forEach((t) => lines.push({ t, size: 11 }));
    } else {
      lines.push({ t: "leo", size: 10, bold: true });
      if (m.steps.length) lines.push({ t: `Worked through ${m.steps.length} steps`, size: 9 });
      if (m.questions?.answers) m.questions.items.forEach((q, i) => lines.push({ t: `${q.q} ${m.questions!.answers![i] ?? "Skipped"}`, size: 9 }));
      wrap(m.answer.replace(/\*\*|`|^#+\s/gm, ""), 92).forEach((t) => lines.push({ t, size: 11 }));
    }
    lines.push({ t: "", size: 8 });
  }

  const pages: string[] = [];
  let y = 800;
  let cur = "";
  for (const l of lines) {
    const h = l.size * 1.45;
    if (y - h < 48) {
      pages.push(cur);
      cur = "";
      y = 800;
    }
    y -= h;
    if (l.t) cur += `BT /${l.bold ? "F2" : "F1"} ${l.size} Tf 50 ${y.toFixed(1)} Td (${clean(l.t)}) Tj ET\n`;
  }
  pages.push(cur);

  const objs: string[] = [];
  const add = (s: string) => objs.push(s) && objs.length;
  const catalog = add("");
  const pagesId = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  for (const content of pages) {
    const c = add(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Contents ${c} 0 R /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([out], { type: "application/pdf" });
}

export async function shareChatPdf(chat: Chat) {
  const blob = chatToPdf(chat);
  const name = `${chat.title.replace(/[^\w -]+/g, "").trim() || "leo chat"}.pdf`;
  const file = new File([blob], name, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: chat.title });
      return "shared";
    } catch {
      /* cancelled: fall through to download */
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
