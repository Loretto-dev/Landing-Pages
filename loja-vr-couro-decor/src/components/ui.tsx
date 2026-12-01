import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variante = "principal" | "secundario" | "couro";

const base =
  "tap inline-flex items-center justify-center gap-2 rounded-[6px] px-6 py-3 font-semibold leading-none whitespace-nowrap transition-[transform,background-color,box-shadow] duration-200 ease-out active:translate-y-px active:scale-[0.98] motion-reduce:transition-none";

const estilos: Record<Variante, string> = {
  principal:
    "bg-accent text-accent-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_1px_0_rgb(0_0_0/0.25)] hover:bg-accent-hover",
  secundario: "border-2 border-fg text-fg hover:bg-fg hover:text-bg",
  couro: "border-2 border-accent text-on-leather hover:bg-accent hover:text-accent-fg",
};

export function Botao({
  variante = "principal",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={`${base} ${estilos[variante]} ${className}`} {...props} />;
}

export function BotaoAcao({
  variante = "principal",
  className = "",
  ...props
}: ComponentProps<"button"> & { variante?: Variante }) {
  return (
    <button
      className={`${base} ${estilos[variante]} disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...props}
    />
  );
}

export function Container({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

export function Titulo({
  children,
  className = "",
  as: Tag = "h2",
}: {
  children: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <Tag className={`font-display text-3xl leading-[1.15] font-semibold tracking-normal text-balance md:text-4xl ${className}`}>
      {children}
    </Tag>
  );
}
