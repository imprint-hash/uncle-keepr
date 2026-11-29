// A tiny text-only PDF writer (Helvetica, one page), enough to make real invoice PDFs for the
// sample company without any dependency.
const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/[^\x20-\x7e]/g, "?");

export function textPdf(lines, { title = "Invoice" } = {}) {
  let y = 790;
  const ops = ["BT", "/F2 18 Tf", `50 ${y} Td`, `(${esc(title)}) Tj`, "ET"];
  y -= 34;
  for (const raw of lines) {
    const bold = raw.startsWith("**");
    const line = bold ? raw.slice(2) : raw;
    ops.push("BT", `/${bold ? "F2" : "F1"} 11 Tf`, `50 ${y} Td`, `(${esc(line)}) Tj`, "ET");
    y -= line === "" ? 10 : 17;
  }
  const stream = ops.join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
