import { ArrowRight } from "lucide-react";

export const TagTitle = ({ title, about }: { title: string; about: string }) => (
  <header className="tag-title"><h1>{title}</h1><p>{about}</p></header>
);

export const Go = ({ children }: { children: string }) => <><span>{children}</span><ArrowRight className="tag-arrow size-5" aria-hidden="true" /></>;
