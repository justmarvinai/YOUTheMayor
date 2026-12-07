// A very small helper for building DOM by hand. The interface moves to Preact when real panels arrive.

type Child = Node | string | false | null | undefined;

export interface Props {
  class?: string;
  id?: string;
  style?: string;
  title?: string;
  disabled?: boolean;
  type?: string;
  href?: string;
  src?: string;
  alt?: string;
  /** The accessible name, for an element whose content does not say it (an icon button). */
  label?: string;
  onclick?: (e: MouseEvent) => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.class) node.className = props.class;
  if (props.id) node.id = props.id;
  if (props.style) node.setAttribute('style', props.style);
  if (props.title) node.title = props.title;
  if (props.type) node.setAttribute('type', props.type);
  if (props.href) node.setAttribute('href', props.href);
  if (props.src) node.setAttribute('src', props.src);
  if (props.alt !== undefined) node.setAttribute('alt', props.alt);
  if (props.label) node.setAttribute('aria-label', props.label);
  if (props.disabled) node.setAttribute('disabled', '');
  if (props.onclick) (node as HTMLElement).addEventListener('click', props.onclick);
  for (const child of children) if (child) node.append(child);
  return node;
}
