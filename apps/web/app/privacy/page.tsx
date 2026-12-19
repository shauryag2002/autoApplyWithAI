import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — AutoApply Extension & Dashboard",
  description:
    "How AutoApply handles Google authentication, saved job listings, and extracted HR contact emails.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-zinc-200">
      <div className="mb-8 border-b border-zinc-800 pb-6">
        <Link
          href="/"
          className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
        >
          ← Back to Dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-zinc-50">
          Privacy Policy — AutoApply Extension &amp; Dashboard
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Last updated: December 17, 2026
        </p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-zinc-300">
        <section>
          <h2 className="mb-2 text-base font-semibold text-zinc-100">
            1. Overview
          </h2>
          <p>
            AutoApply helps users automate supported job applications on
            InstaHyre and Naukri, save external company-site job listings and HR
            contact emails to their personal dashboard, and optionally refresh
            their Naukri profile on a user-configured daily schedule. We collect
            only the minimum data needed to provide this functionality.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-zinc-100">
            2. Information We Collect
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Google Account Profile (Authentication &amp; Identity):</strong>{" "}
              When you choose to sign in with Google, we receive your Google
              subject ID, email address, display name, and profile avatar URL to
              create and authenticate your personal dashboard account.
            </li>
            <li>
              <strong>Job Listing Website Content (Saved by You):</strong> When
              the extension encounters an external company-site apply button on
              InstaHyre during a user-initiated run, it reads the job title,
              company name, location, job description text, external career
              URL, and any recruiter/HR email addresses displayed in that job
              modal.
            </li>
            <li>
              <strong>Local Extension Storage &amp; Alarms:</strong> Run status,
              activity logs, session tokens, daily Naukri refresh preferences,
              and unsynced saved jobs are stored locally in your browser via{" "}
              <code>chrome.storage.local</code>. If you opt in to PDF resume
              re-upload for the daily Naukri refresh, that PDF file stays
              strictly inside your browser&apos;s local IndexedDB and is only
              dispatched directly to <code>naukri.com/mnjuser/profile</code>{" "}
              using Chrome&apos;s <code>alarms</code> scheduler.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-zinc-100">
            3. How We Use Your Data
          </h2>
          <p>
            Your data is used strictly to authenticate your session and display
            or sync your saved job applications and extracted HR contact emails
            inside your AutoApply dashboard. We do not sell, rent, or transfer
            user data to third parties, and we do not use your data for
            advertising or creditworthiness evaluation.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-zinc-100">
            4. Browser Permissions
          </h2>
          <p>
            The extension only activates on supported job boards (InstaHyre and
            Naukri) and your configured AutoApply backend API. Temporary
            external tabs opened to resolve a company-site career URL or refresh
            your Naukri profile (when explicitly enabled) are closed immediately
            after completion.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold text-zinc-100">
            5. Data Deletion &amp; Contact
          </h2>
          <p>
            You can remove individual saved jobs directly from your AutoApply
            dashboard at any time or sign out to clear your local browser
            session. For account deletion or privacy questions, contact{" "}
            <a
              href="mailto:guptashaurya2002@gmail.com"
              className="text-emerald-400 underline"
            >
              guptashaurya2002@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}

