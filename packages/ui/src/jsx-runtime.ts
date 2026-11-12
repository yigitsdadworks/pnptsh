/**
 * @panoptesh/ui — Lightweight Isomorphic JSX Runtime & SSR/VNode Test Harness
 *
 * Provides zero-dependency JSX factory (`h`, `Fragment`), virtual DOM inspection,
 * deterministic HTML SSR (`renderToHtml`), and interactive event dispatch for all
 * `.tsx` components across `@panoptesh/ui`, `apps/web-enterprise`, `apps/pos-kds-terminal`,
 * `apps/staff-mobile-pwa`, and `apps/guest-owner-superapp`.
 */

export type VNodeChild =
  | VNode
  | string
  | number
  | boolean
  | null
  | undefined
  | VNodeChild[];

export type ComponentProps = Record<string, unknown> & {
  children?: VNodeChild;
};

export type FC<P = Record<string, unknown>> = (
  props: P & { children?: VNodeChild },
) => VNode | null;

export interface VNode {
  readonly __isVNode: true;
  readonly type: string | FC<any> | symbol;
  readonly props: Record<string, unknown>;
  readonly children: VNodeChild[];
}

export const Fragment = Symbol.for('panoptesh.ui.fragment');

export const React = {
  createElement: h,
  Fragment,
};

if (typeof globalThis !== 'undefined' && !(globalThis as unknown as { React?: unknown }).React) {
  (globalThis as unknown as { React: unknown }).React = React;
}

function flattenChildren(rawChildren: VNodeChild[], target: VNodeChild[] = []): VNodeChild[] {
  for (const child of rawChildren) {
    if (Array.isArray(child)) {
      flattenChildren(child, target);
    } else if (child !== null && child !== undefined && typeof child !== 'boolean') {
      target.push(child);
    }
  }
  return target;
}

export function isVNode(value: unknown): value is VNode {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as { __isVNode?: unknown }).__isVNode === true,
  );
}

/**
 * Classic JSX factory (`h(type, props, ...children)`).
 * Evaluates function components eagerly into concrete VNode trees for deterministic
 * server-side and unit-test rendering.
 */
export function h(
  type: string | FC<any> | symbol,
  props?: Record<string, unknown> | null,
  ...rawChildren: VNodeChild[]
): VNode {
  const normalizedProps: Record<string, unknown> = { ...(props ?? {}) };
  const children = flattenChildren(
    rawChildren.length > 0
      ? rawChildren
      : normalizedProps.children !== undefined
        ? [normalizedProps.children as VNodeChild]
        : [],
  );
  normalizedProps.children = children;

  if (typeof type === 'function') {
    const rendered = type(normalizedProps);
    if (!rendered) {
      return {
        __isVNode: true,
        type: Fragment,
        props: {},
        children: [],
      };
    }
    return rendered;
  }

  return {
    __isVNode: true,
    type,
    props: normalizedProps,
    children,
  };
}

const VOID_HTML_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeStyleObject(styleObj: Record<string, string | number | undefined>): string {
  const parts: string[] = [];
  for (const [key, val] of Object.entries(styleObj)) {
    if (val === undefined || val === null || val === '') continue;
    const kebabKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
    parts.push(`${kebabKey}:${String(val)}`);
  }
  return parts.join(';');
}

/**
 * Renders any `.tsx` VNode tree into deterministic semantic HTML.
 */
export function renderToHtml(node: VNodeChild): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return escapeHtml(String(node));
  }
  if (Array.isArray(node)) {
    return node.map((item) => renderToHtml(item)).join('');
  }
  if (!isVNode(node)) {
    return '';
  }

  if (node.type === Fragment || typeof node.type === 'symbol') {
    return node.children.map((c) => renderToHtml(c)).join('');
  }

  if (typeof node.type === 'function') {
    const resolved = node.type({ ...node.props, children: node.children });
    return renderToHtml(resolved);
  }

  const tag = node.type;
  const attrParts: string[] = [];

  for (const [rawKey, rawVal] of Object.entries(node.props)) {
    if (
      rawKey === 'children' ||
      rawKey === 'key' ||
      rawKey === 'ref' ||
      rawVal === undefined ||
      rawVal === null ||
      rawVal === false
    ) {
      continue;
    }

    if (typeof rawVal === 'function') {
      if (
        rawKey === 'onClick' ||
        rawKey === 'onChange' ||
        rawKey === 'onSubmit' ||
        rawKey === 'onKeyDown' ||
        rawKey === 'onInput'
      ) {
        const flagAttr = `data-has-${rawKey.toLowerCase()}`;
        if (!(flagAttr in node.props)) {
          attrParts.push(`${flagAttr}="true"`);
        }
      }
      continue;
    }

    const attrName = rawKey === 'className' ? 'class' : rawKey === 'htmlFor' ? 'for' : rawKey;

    if (rawVal === true) {
      attrParts.push(attrName);
    } else if (attrName === 'style' && typeof rawVal === 'object') {
      const serialized = serializeStyleObject(
        rawVal as Record<string, string | number | undefined>,
      );
      if (serialized) {
        attrParts.push(`style="${escapeHtml(serialized)}"`);
      }
    } else {
      attrParts.push(`${attrName}="${escapeHtml(String(rawVal))}"`);
    }
  }

  const openTag = attrParts.length > 0 ? `<${tag} ${attrParts.join(' ')}>` : `<${tag}>`;
  if (VOID_HTML_TAGS.has(tag)) {
    return openTag;
  }

  const innerHtml = node.children.map((c) => renderToHtml(c)).join('');
  return `${openTag}${innerHtml}</${tag}>`;
}

/**
 * Recursively finds all VNodes matching a predicate.
 */
export function findVNodes(
  root: VNodeChild,
  predicate: (node: VNode) => boolean,
  results: VNode[] = [],
): VNode[] {
  if (!root || typeof root === 'boolean' || typeof root === 'string' || typeof root === 'number') {
    return results;
  }
  if (Array.isArray(root)) {
    for (const item of root) {
      findVNodes(item, predicate, results);
    }
    return results;
  }
  if (isVNode(root)) {
    if (predicate(root)) {
      results.push(root);
    }
    for (const child of root.children) {
      findVNodes(child, predicate, results);
    }
  }
  return results;
}

/**
 * Queries a single VNode by `data-testid`.
 */
export function queryByTestId(root: VNodeChild, testId: string): VNode | undefined {
  return findVNodes(root, (n) => n.props['data-testid'] === testId)[0];
}

/**
 * Queries all VNodes matching `data-testid`.
 */
export function queryAllByTestId(root: VNodeChild, testId: string): VNode[] {
  return findVNodes(root, (n) => n.props['data-testid'] === testId);
}

/**
 * Extracts flattened text content from a VNode subtree.
 */
export function getTextContent(node: VNodeChild): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map((item) => getTextContent(item)).join('');
  }
  if (isVNode(node)) {
    return node.children.map((c) => getTextContent(c)).join('');
  }
  return '';
}

/**
 * Triggers an `onClick` handler on the element matching `testId`.
 */
export function triggerClick(root: VNodeChild, testId: string, eventPayload: unknown = {}): void {
  const target = queryByTestId(root, testId);
  if (!target) {
    throw new Error(`Element with data-testid="${testId}" not found in VNode tree`);
  }
  const onClick = target.props.onClick;
  if (typeof onClick !== 'function') {
    throw new Error(`Element with data-testid="${testId}" does not have an onClick handler`);
  }
  (onClick as (ev: unknown) => void)(eventPayload);
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    type Element = VNode;
    interface ElementChildrenAttribute {
      children: Record<string, unknown>;
    }
    interface IntrinsicAttributes {
      key?: string | number | undefined;
    }
    interface HtmlElemProps {
      id?: string | undefined;
      className?: string | undefined;
      style?: Record<string, string | number | undefined> | string | undefined;
      title?: string | undefined;
      role?: string | undefined;
      tabIndex?: number | undefined;
      disabled?: boolean | undefined;
      checked?: boolean | undefined;
      readOnly?: boolean | undefined;
      required?: boolean | undefined;
      hidden?: boolean | undefined;
      type?: string | undefined;
      name?: string | undefined;
      value?: string | number | undefined;
      defaultValue?: string | number | undefined;
      placeholder?: string | undefined;
      href?: string | undefined;
      src?: string | undefined;
      alt?: string | undefined;
      htmlFor?: string | undefined;
      colSpan?: number | undefined;
      rowSpan?: number | undefined;
      min?: number | string | undefined;
      max?: number | string | undefined;
      step?: number | string | undefined;
      width?: number | string | undefined;
      height?: number | string | undefined;
      viewBox?: string | undefined;
      fill?: string | undefined;
      stroke?: string | undefined;
      strokeWidth?: number | string | undefined;
      d?: string | undefined;
      cx?: number | string | undefined;
      cy?: number | string | undefined;
      r?: number | string | undefined;
      x?: number | string | undefined;
      y?: number | string | undefined;
      points?: string | undefined;
      onClick?: ((event?: any) => void) | undefined;
      onChange?: ((event?: any) => void) | undefined;
      onSubmit?: ((event?: any) => void) | undefined;
      onKeyDown?: ((event?: any) => void) | undefined;
      children?: VNodeChild | undefined;
      [dataOrAriaAttribute: string]: unknown;
    }
    interface IntrinsicElements {
      [elemName: string]: HtmlElemProps;
    }
  }
}
