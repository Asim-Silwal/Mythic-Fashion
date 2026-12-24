"use client";

import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import Link from "next/link";
import { ShopTheme } from "./theme";

export function Crumbs({ label, trail, current }: { label: string; trail: { href: string; name: string }[]; current: string }) {
  return (
    <ShopTheme><Breadcrumbs label={label} className="mb-3 flex min-h-11 items-center">
      {trail.map((x) => <BreadcrumbItem key={x.href} href={x.href} as={Link}>{x.name}</BreadcrumbItem>)}
      <BreadcrumbItem isCurrent>{current}</BreadcrumbItem>
    </Breadcrumbs></ShopTheme>
  );
}
