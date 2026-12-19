import type { CreateSavedJobInput } from "@repo/shared";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IGNORED_EMAIL_PREFIXES = [
  "noreply",
  "no-reply",
  "donotreply",
  "do-not-reply",
];
const IGNORED_EMAIL_DOMAINS = ["example.com", "sentry.io", "wixpress.com"];

export function isValidCapturedExternalUrl(
  url: string | null | undefined
): url is string {
  if (!url || !/^https?:\/\//i.test(url)) {
    return false;
  }
  return !url.includes("#instahyre=");
}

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

export function extractInstahyreJobDraft(
  modalRoot: ParentNode,
  externalUrl: string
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

  return {
    source: "instahyre",
    title,
    company,
    ...(location ? { location } : {}),
    jobUrl: window.location.href,
    externalUrl,
    ...(description ? { description } : {}),
    hrEmails,
  };
}

export function extractNaukriJobDraft(
  root: ParentNode,
  externalUrl: string,
  fallback?: {
    title?: string;
    company?: string;
    location?: string;
    jobUrl?: string;
  }
): CreateSavedJobInput {
  const title =
    firstText(root, [
      "#job_header h1.styles_jd-header-title__rZwM1",
      "#job_header header h1",
      "#job_header h1",
      "h1",
    ]) ||
    fallback?.title ||
    "Untitled Role";

  const company =
    firstText(root, [
      "#job_header .styles_jd-header-comp-name__MvqAI a",
      "#job_header .styles_jd-header-comp-name__MvqAI",
      ".comp-name",
    ]) ||
    fallback?.company ||
    "Company on Naukri";

  const location =
    firstText(root, [
      "#job_header .styles_jhc__location__W_pVs",
      "#job_header .styles_jhc__loc___Du2H",
      ".locWdth",
    ]) || fallback?.location;

  const description = firstText(root, [
    ".styles_JDC__dang-inner-html__h0K4t",
    "section[class*='job-desc']",
    "div[class*='job-desc']",
    "#job_description",
  ]).slice(0, 12000);

  const hrEmails = extractEmailsFromRoot(root);

  return {
    source: "naukri",
    title,
    company,
    ...(location ? { location } : {}),
    jobUrl: fallback?.jobUrl || window.location.href,
    externalUrl,
    ...(description ? { description } : {}),
    hrEmails,
  };
}
