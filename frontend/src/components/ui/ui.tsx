import { type ReactNode } from "react";
import { ShieldCheck, type LucideIcon } from "lucide-react";

export type AvatarPerson = { initials: string; tone: string };
export function Action({ children, onClick, secondary = false, icon: Icon, type = "button", disabled = false }: { children: ReactNode; onClick?: () => void; secondary?: boolean; icon?: LucideIcon; type?: "button" | "submit"; disabled?: boolean }) {
  return <button className={`button ${secondary ? "button-secondary" : "button-primary"}`} type={type} onClick={onClick} disabled={disabled}>{Icon && <Icon size={15} />}{children}</button>;
}

export function Avatar({ person, small = false }: { person?: AvatarPerson; small?: boolean }) {
  return <span className={`avatar ${person?.tone ?? "gold"} ${small ? "avatar-small" : ""}`}>{person?.initials ?? "AK"}</span>;
}

export function Pill({ children, tone = "gray" }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}><i />{children}</span>;
}

export function PageHeading({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="page-title"><div><h1>{title}</h1><p>{detail}</p></div>{action && <div className="title-actions">{action}</div>}</div>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice"><ShieldCheck size={15} />{children}</div>;
}
