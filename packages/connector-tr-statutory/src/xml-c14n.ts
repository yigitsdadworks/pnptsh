/**
 * Structural XML Parser, Inclusive C14N 1.1 & W3C Exclusive XML Canonicalization (xml-exc-c14n#)
 * for UBL-TR 1.2.1 XAdES-BES. Shared canonically via @panoptesh/contracts.
 */
export {
  type XmlElementNode,
  type XmlTextNode,
  type XmlNode,
  parseXmlDocument,
  findFirstElementByTag,
  findElementsByTag,
  getElementTextContent,
  getElementAttr,
  findElementWithAncestors,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
} from '@panoptesh/contracts';
