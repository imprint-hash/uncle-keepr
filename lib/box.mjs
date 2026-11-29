// Box is where the bills live. Keepr reads invoices from a "Keepr/Bills" folder using Box's own
// extracted-text representation, and files its reports and draft cancellation letters back into
// "Keepr/Reports". All through the Sprites gateway: the Box token never enters this Sprite.
import { call } from "./gateway.mjs";

async function child(parentId, name) {
  const items = await call("box", `/2.0/folders/${parentId}/items?limit=1000&fields=id,name,type`);
  return (items.entries || []).find((e) => e.type === "folder" && e.name === name) || null;
}
export async function folder(path) {
  let id = "0";
  for (const name of path.split("/")) {
    const hit = await child(id, name);
    id = hit ? hit.id : (await call("box", "/2.0/folders", { method: "POST", body: { name, parent: { id } } })).id;
  }
  return id;
}

export async function listFiles(folderId) {
  const r = await call("box", `/2.0/folders/${folderId}/items?limit=1000&fields=id,name,type,modified_at,size`);
  return (r.entries || []).filter((e) => e.type === "file");
}

export async function upload(folderId, name, bytes, type = "application/pdf") {
  const existing = (await listFiles(folderId)).find((f) => f.name === name);
  const form = new FormData();
  form.append("attributes", JSON.stringify(existing ? { name } : { name, parent: { id: folderId } }));
  form.append("file", new Blob([bytes], { type }), name);
  const path = existing ? `/upload/files/${existing.id}/content` : "/upload/files/content";
  const r = await call("box", path, { method: "POST", body: form, timeoutMs: 90e3 });
  return r.entries?.[0] || r;
}

// Text of a simple PDF: the strings drawn with Tj. Enough for text-based invoices.
export function pdfText(buf) {
  const s = buf.toString("latin1");
  const out = [];
  for (const m of s.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) out.push(m[1].replace(/\\([()\\])/g, "$1"));
  return out.join("\n");
}

export async function text(fileId) { return pdfText(await download(fileId)); }

export async function download(fileId) {
  const r = await call("box", `/2.0/files/${fileId}/content`, { raw: true, timeoutMs: 60e3 });
  if (!r.ok) throw new Error(`box download ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
