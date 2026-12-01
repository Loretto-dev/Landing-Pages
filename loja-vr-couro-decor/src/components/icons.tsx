import { Bag, Belt, Handbag, Horse, Lamp, Wallet } from "@phosphor-icons/react/dist/ssr";

const mapa = { belt: Belt, wallet: Wallet, handbag: Handbag, horse: Horse, lamp: Lamp, bag: Bag } as const;
export type NomeIcone = keyof typeof mapa;

export function IconeCategoria({ nome, className }: { nome: NomeIcone; className?: string }) {
  const Icone = mapa[nome] ?? Bag;
  return <Icone weight="regular" className={className} aria-hidden />;
}
