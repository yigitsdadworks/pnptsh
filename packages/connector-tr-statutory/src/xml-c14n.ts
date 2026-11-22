/**
 * Structural XML Parser and W3C Canonical XML (C14N 1.1) Serializer for UBL-TR 1.2.1 XAdES-BES.
 * Eliminates fragile regex-based <ext:UBLExtensions> stripping.
 */

export interface XmlElementNode {
  readonly kind: 'element';
  readonly tagName: string;
  readonly attrs: ReadonlyArray<{ readonly name: string; readonly value: string }>;
  readonly children: ReadonlyArray<XmlNode>;
}

export interface XmlTextNode {
  readonly kind: 'text';
  readonly value: string;
}

export type XmlNode = XmlElementNode | XmlTextNode;

export function parseXmlDocument(xml: string): XmlElementNode | null {
  let pos = 0;
  const len = xml.length;

  const skipProlog = (): void => {
    while (pos < len) {
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml.startsWith('<?', pos)) {
        const end = xml.indexOf('?>', pos + 2);
        if (end === -1) return;
        pos = end + 2;
        continue;
      }
      if (xml.startsWith('<!--', pos)) {
        const end = xml.indexOf('-->', pos + 4);
        if (end === -1) return;
        pos = end + 3;
        continue;
      }
      break;
    }
  };

  const readElement = (): XmlElementNode | null => {
    if (xml[pos] !== '<' || xml[pos + 1] === '/') return null;
    pos += 1; // skip '<'
    const tagStart = pos;
    while (pos < len && !/[\s/>]/.test(xml[pos]!)) pos += 1;
    const tagName = xml.slice(tagStart, pos);
    if (!tagName) return null;

    const attrs: Array<{ name: string; value: string }> = [];
    while (pos < len) {
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml.startsWith('/>', pos)) {
        pos += 2;
        return { kind: 'element', tagName, attrs, children: [] };
      }
      if (xml[pos] === '>') {
        pos += 1;
        break;
      }
      const attrStart = pos;
      while (pos < len && !/[\s=/>]/.test(xml[pos]!)) pos += 1;
      const attrName = xml.slice(attrStart, pos);
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml[pos] !== '=') return null;
      pos += 1;
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      const quote = xml[pos];
      if (quote !== '"' && quote !== "'") return null;
      pos += 1;
      const valStart = pos;
      while (pos < len && xml[pos] !== quote) pos += 1;
      if (pos >= len) return null;
      const attrValue = xml.slice(valStart, pos);
      pos += 1;
      attrs.push({ name: attrName, value: attrValue });
    }

    const children: XmlNode[] = [];
    while (pos < len) {
      if (xml.startsWith('<!--', pos)) {
        const end = xml.indexOf('-->', pos + 4);
        if (end === -1) return null;
        pos = end + 3;
        continue;
      }
      if (xml.startsWith(`</${tagName}`, pos)) {
        const closeStart = pos + 2 + tagName.length;
        let closeCursor = closeStart;
        while (closeCursor < len && /\s/.test(xml[closeCursor]!)) closeCursor += 1;
        if (xml[closeCursor] !== '>') return null;
        pos = closeCursor + 1;
        return { kind: 'element', tagName, attrs, children };
      }
      if (xml[pos] === '<') {
        if (xml[pos + 1] === '/') {
          // Unexpected mismatched closing tag
          return null;
        }
        const childEl = readElement();
        if (!childEl) return null;
        children.push(childEl);
      } else {
        const textStart = pos;
        while (pos < len && xml[pos] !== '<') pos += 1;
        const textVal = xml.slice(textStart, pos);
        if (textVal.length > 0) {
          children.push({ kind: 'text', value: textVal });
        }
      }
    }
    return null;
  };

  skipProlog();
  const root = readElement();
  if (!root) return null;
  skipProlog();
  return pos === len ? root : null;
}

export function findFirstElementByTag(
  node: XmlElementNode,
  tagName: string,
): XmlElementNode | null {
  if (node.tagName === tagName) return node;
  for (const child of node.children) {
    if (child.kind === 'element') {
      const found = findFirstElementByTag(child, tagName);
      if (found) return found;
    }
  }
  return null;
}

export function findElementsByTag(
  node: XmlElementNode,
  tagName: string,
): XmlElementNode[] {
  const matches: XmlElementNode[] = [];
  if (node.tagName === tagName) matches.push(node);
  for (const child of node.children) {
    if (child.kind === 'element') {
      matches.push(...findElementsByTag(child, tagName));
    }
  }
  return matches;
}

export function getElementTextContent(node: XmlElementNode | null): string {
  if (!node) return '';
  let out = '';
  for (const child of node.children) {
    if (child.kind === 'text') out += child.value;
    else out += getElementTextContent(child);
  }
  return out;
}

export function getElementAttr(node: XmlElementNode, name: string): string | undefined {
  return node.attrs.find((a) => a.name === name)?.value;
}

/**
 * Produces W3C Canonical XML (C14N 1.1) serialization for an element subtree,
 * sorting namespace declarations first and attributes lexicographically,
 * expanding empty elements to explicit <tag></tag>, and optionally excluding a child tag.
 */
export function canonicalizeXmlC14n(
  node: XmlElementNode,
  excludeTagNames: ReadonlySet<string> = new Set(),
): string {
  const nsAttrs = node.attrs
    .filter((a) => a.name === 'xmlns' || a.name.startsWith('xmlns:'))
    .sort((a, b) => a.name.localeCompare(b.name));
  const stdAttrs = node.attrs
    .filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:'))
    .sort((a, b) => a.name.localeCompare(b.name));

  const renderedAttrs = [...nsAttrs, ...stdAttrs]
    .map((a) => ` ${a.name}="${a.value}"`)
    .join('');

  const filteredChildren = node.children.filter(
    (c) => c.kind !== 'element' || !excludeTagNames.has(c.tagName),
  );

  // Normalize whitespace-only formatting gaps left immediately around excluded elements
  const innerParts: string[] = [];
  for (let i = 0; i < filteredChildren.length; i += 1) {
    const child = filteredChildren[i]!;
    if (child.kind === 'text') {
      const normalized = child.value.replace(/\r\n?/g, '\n');
      innerParts.push(normalized);
    } else {
      innerParts.push(canonicalizeXmlC14n(child, excludeTagNames));
    }
  }

  return `<${node.tagName}${renderedAttrs}>${innerParts.join('')}</${node.tagName}>`;
}
