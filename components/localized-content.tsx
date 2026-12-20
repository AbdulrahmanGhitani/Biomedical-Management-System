"use client";

import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import type { Language } from "@/lib/types";
import { useAppLanguage } from "@/lib/api/hooks";
import { translateUiCopy } from "@/lib/i18n";

const localizedAttributes = [
  "aria-label",
  "aria-description",
  "placeholder",
  "title",
  "alt",
] as const;

function localizeNode(node: ReactNode, language: Language): ReactNode {
  if (typeof node === "string") return translateUiCopy(language, node);
  if (Array.isArray(node)) return Children.map(node, (child) => localizeNode(child, language));
  if (!isValidElement(node)) return node;

  const props = node.props as Record<string, unknown>;
  const localizedProps: Record<string, unknown> = {};

  for (const attribute of localizedAttributes) {
    const value = props[attribute];
    if (typeof value === "string") localizedProps[attribute] = translateUiCopy(language, value);
  }

  if ("children" in props)
    localizedProps.children = localizeNode(props.children as ReactNode, language);
  return cloneElement(node as ReactElement, localizedProps);
}

export function LocalizedContent({
  children,
  language,
}: {
  children: ReactNode;
  language: Language;
}) {
  return <>{localizeNode(children, language)}</>;
}

export function AppLocalizedContent({ children }: { children: ReactNode }) {
  const { language } = useAppLanguage();
  return <LocalizedContent language={language}>{children}</LocalizedContent>;
}
