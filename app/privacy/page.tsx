import './privacy.styles.scss';

import { type Metadata } from 'next';
import Link from 'next/link';

import { seoService } from '@/modules/seo';
import { Container, Footer } from '@/modules/shared';

/** Search and social metadata for the privacy information page. */
export const metadata: Metadata = seoService.getPrivacyMetadata();

/** Explains the limited browser storage, analytics, and diagnostics used by the portfolio. */
export default function PrivacyPage() {
  return (
    <div className="privacy-page">
      <Container as="main" maxWidth="800px">
        <Link href="/" scroll={false} aria-label="Return to the portfolio">
          ← Back to the portfolio
        </Link>

        <h1>Privacy</h1>
        <p>
          This portfolio collects a small amount of pseudonymous usage data to understand whether
          the site works well and which parts visitors use. It does not ask for an account or attach
          analytics to a known identity.
        </p>

        <h2>Browser storage</h2>
        <p>
          A theme cookie stores the selected light, dark, or system appearance. Local storage
          records that the analytics notice has been seen and retains assistant request timestamps
          for up to 24 hours so the chat can explain and enforce its visible visitor limits. These
          timestamps contain no question or response text. Firebase Analytics may use its own
          browser identifiers to distinguish visits and sessions.
        </p>

        <h2>Portfolio assistant</h2>
        <p>
          Questions submitted to the portfolio assistant are sent to Google’s Gemini API through
          Genkit. The assistant retrieves relevant information from the current published project
          index to produce an answer. It does not require a name, email address, account, or other
          profile information. Do not include personal or confidential information in a question.
        </p>
        <p>
          Questions and generated answers are not sent through Firebase Analytics. Completed
          exchanges are appended to one Cloud Firestore document for up to 30 days so Miguel can
          review how the assistant is used and improve its published answers. The document ID is a
          salted one-way hash of the request address; the raw address is never stored. Visitors who
          share a public address may therefore share the same retained conversation.
        </p>
        <p>
          Google processes each request to generate the answer under its own service terms and
          retention settings. The assistant is limited to questions about Miguel’s published work
          and may still produce an inaccurate answer.
        </p>

        <h2>Request limits</h2>
        <p>
          Executable portfolio API routes use short-lived counters to prevent automated abuse and
          unexpected model costs. The server salts and hashes the request address before using it as
          a counter key; it does not place the raw address in the rate-limit key. Counters are
          processed by Upstash and expire with their configured minute, daily, or 30-day windows.
          The chat also keeps a local timestamp-only copy of its visitor quota for immediate
          feedback, but the server remains authoritative. The public read-only MCP endpoint uses the
          same server protection but does not call an AI model.
        </p>

        <h2>Analytics and diagnostics</h2>
        <p>
          Firebase Analytics records sanitized page paths, project opens, navigation destinations,
          link categories, search-bar usage, theme choices, assistant opens, request and response
          counts, and fixed exception categories. Assistant questions, answers, and conversation
          identifiers are excluded. Server failures may also appear in Firebase App Hosting logs.
        </p>
        <p>
          Search text, page text, raw error messages and stacks, full outbound URLs, user IDs, exact
          coordinates, and other user-entered values are not sent through custom analytics events.
          Query strings and URL fragments are removed from recorded paths.
        </p>
        <p>
          Genkit exports operational traces and metrics through Firebase in production. Prompt and
          response logging is disabled, so assistant questions, conversation history, retrieved
          project content, and generated answers are excluded from that telemetry.
        </p>

        <h2>Notice</h2>
        <p>
          The on-site notice is informational rather than an accept-or-reject control. Selecting
          <strong> OK</strong> only dismisses that notice.
        </p>

        <h2>Retention and service providers</h2>
        <p>
          Analytics data is processed by Google through Firebase and retained according to the
          linked GA4 property settings. Hosting and server logs are processed by Firebase App
          Hosting and are kept only for operational diagnostics under the configured project
          retention settings. Assistant requests are processed by Google’s Gemini API through
          Genkit, completed conversations are stored in Cloud Firestore for up to 30 days, and
          request counters are processed by Upstash.
        </p>

        <h2>Your browser controls</h2>
        <p>
          You can remove the theme cookie, notice preference, assistant quota timestamps, and
          analytics identifiers through your browser’s site-data controls. Clearing local quota
          timestamps does not reset the authoritative server limit. Browser privacy protections,
          content blockers, and disabled JavaScript may also prevent Analytics from running; the
          portfolio content remains available without it. Assistant history is server-side and
          expires through the configured Firestore retention policy.
        </p>

        <h2>Changes</h2>
        <p>
          This page will be updated when the portfolio starts collecting a different category of
          information or changes its analytics providers. The current version describes only the
          behavior implemented in this repository.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about this information can be sent to{' '}
          <a href="mailto:contact@miguelbogota.dev">contact@miguelbogota.dev</a>.
        </p>
      </Container>
      <Footer />
    </div>
  );
}
