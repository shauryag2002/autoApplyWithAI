import type { CreateSavedJobInput } from "@repo/shared";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IGNORED_EMAIL_PREFIXES = [
  "noreply",
  "no-reply",
  "donotreply",
  "do-not-reply",
];
const IGNORED_EMAIL_DOMAINS = ["example.com", "sentry.io", "wixpress.com"];

export function extractEmailsFromText(text: string): string[] {
  const matches = text.match(EMAIL_REGEX) ?? [];
  const unique = new Set<string>();

  for (const raw of matches) {
    const email = raw.trim().toLowerCase();
    const [localPart = "", domain = ""] = email.split("@");
    if (
      !localPart ||
      !domain ||
      IGNORED_EMAIL_PREFIXES.some((prefix) => localPart.startsWith(prefix)) ||
      IGNORED_EMAIL_DOMAINS.some((ignored) => domain.endsWith(ignored)) ||
      /\.(png|jpg|jpeg|svg|webp|gif|css|js)$/i.test(domain)
    ) {
      continue;
    }
    unique.add(email);
  }

  return Array.from(unique);
}

export function extractEmailsFromRoot(root: ParentNode): string[] {
  const collected = new Set<string>();

  const mailtoLinks = Array.from(root.querySelectorAll('a[href^="mailto:"]'));
  for (const link of mailtoLinks) {
    const href = link.getAttribute("href") ?? "";
    const address = href.replace(/^mailto:/i, "").split("?")[0] ?? "";
    for (const email of extractEmailsFromText(address)) {
      collected.add(email);
    }
  }

  const textContent =
    root instanceof Element
      ? (root.textContent ?? "")
      : (document.body?.textContent ?? "");
  for (const email of extractEmailsFromText(textContent)) {
    collected.add(email);
  }

  return Array.from(collected);
}

function firstText(root: ParentNode, selectors: string[]): string {
  for (const selector of selectors) {
    const el = root.querySelector(selector);
    const text = el?.textContent?.trim();
    if (text) {
      return text;
    }
  }
  return "";
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function buildUniqueExternalUrl(
  directExternalUrl: string | null,
  modalRoot: ParentNode,
  title: string,
  company: string
): string {
  if (directExternalUrl && /^https?:\/\//i.test(directExternalUrl)) {
    return directExternalUrl;
  }

  const companyWebsite =
    modalRoot
      .querySelector<HTMLAnchorElement>("a#employer-website[href]")
      ?.getAttribute("href") ?? "";

  const base = /^https?:\/\//i.test(companyWebsite)
    ? companyWebsite
    : window.location.href;

  try {
    const parsed = new URL(base);
    parsed.hash = `instahyre=${toSlug(`${company}-${title}`)}`;
    return parsed.toString();
  } catch {
    return window.location.href;
  }
}

export function extractInstahyreJobDraft(
  modalRoot: ParentNode,
  directExternalUrl: string | null
): CreateSavedJobInput {
  const title =
    firstText(modalRoot, [
      ".profile-heading .profile-info h1",
      ".job-title",
      ".job-name",
      "h1",
      "h2",
    ]) || "Untitled Role";

  const company =
    firstText(modalRoot, [
      ".profile-heading .profile-info h2.company-name",
      ".company-name",
      ".employer-name",
      "h3",
    ]) || "Company on InstaHyre";

  const location = firstText(modalRoot, [
    ".profile-heading .job-locations .location-span",
    ".job-locations",
    ".location",
  ]);

  const description = firstText(modalRoot, [
    "#job-description .profile-content.job-description",
    "#job-description",
    ".job-description",
    ".modal-body",
  ]).slice(0, 12000);

  const hrEmails = extractEmailsFromRoot(modalRoot);
  const externalUrl = buildUniqueExternalUrl(
    directExternalUrl,
    modalRoot,
    title,
    company
  );

  return {
    source: "instahyre",
    title,
    company,
    ...(location ? { location } : {}),
    jobUrl: window.location.href,
    externalUrl,
    ...(description ? { description } : {}),
    hrEmails,
    notes: directExternalUrl
      ? undefined
      : "External company-site job saved from InstaHyre modal.",
  };
}
