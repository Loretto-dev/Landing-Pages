"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "@phosphor-icons/react";
import { erroCaixa } from "@/components/campos";

async function comprimir(arquivo: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, 2400 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * escala);
    c.height = Math.round(img.height * escala);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.9));
    return blob && blob.size < arquivo.size ? blob : arquivo;
  } catch {
    return arquivo; // formato que o navegador nao abre: o servidor confere
  }
}

export function EnviarFotos({ produtoId }: { produtoId: string }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string[] } | null>(null);
  const [enviando, setEnviando] = useState<string>("");

  async function enviar(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const erros: string[] = [];
    const avisos: string[] = [];
    let certas = 0;
    for (const [i, arq] of [...lista].entries()) {
      setEnviando(`Enviando foto ${i + 1} de ${lista.length}...`);
      const corpo = new FormData();
      corpo.set("produto", produtoId);
      corpo.set("arquivo", await comprimir(arq), arq.name);
      try {
        const r = await fetch("/api/admin/fotos", { method: "POST", body: corpo });
        const j = (await r.json()) as { erro?: string; avisos?: string[] };
        if (!r.ok) erros.push(`${arq.name}: ${j.erro ?? "não consegui enviar."}`);
        else { certas++; avisos.push(...(j.avisos ?? []).map((a) => `${arq.name}: ${a}`)); }
      } catch {
        erros.push(`${arq.name}: sem conexão. Tente de novo.`);
      }
    }
    setEnviando("");
    if (entrada.current) entrada.current.value = "";
    setMsg(erros.length ? { tipo: "erro", texto: erros } : { tipo: "ok", texto: [`${certas} foto(s) enviada(s).`, ...avisos] });
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      <label className="tap inline-flex w-fit cursor-pointer items-center gap-2 rounded-[6px] bg-accent px-6 py-3 font-semibold text-accent-fg hover:bg-accent-hover has-[:disabled]:opacity-60">
        <Camera size={22} aria-hidden /> Adicionar fotos
        <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp,image/*" multiple className="sr-only" disabled={Boolean(enviando)} onChange={(e) => enviar(e.target.files)} />
      </label>
      <p className="text-sm text-muted">No celular, você escolhe entre tirar a foto agora ou pegar da galeria. A primeira foto vira a capa.</p>
      {enviando && <p role="status" className="font-medium">{enviando}</p>}
      {msg && (
        <ul role={msg.tipo === "erro" ? "alert" : "status"} className={msg.tipo === "erro" ? erroCaixa : "rounded-[6px] border-2 border-ok px-4 py-3 font-medium"}>
          {msg.texto.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
    </div>
  );
}
