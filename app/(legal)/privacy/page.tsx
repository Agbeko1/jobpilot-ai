import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy policy</h1>
      <p>This policy explains what JobPilot AI collects, why, and the choices you have. Replace the bracketed details before launch.</p>
      <h2>Who we are</h2>
      <p>JobPilot AI is operated by [LEGAL BUSINESS NAME], [REGISTERED ADDRESS], Ghana. Contact: [PRIVACY EMAIL].</p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: your email address, first name and the answers you give during setup.</li>
        <li>Content you add: CVs, job adverts, cover letters, interview answers and application notes.</li>
        <li>Billing records: plan, payment status and references from our payment processor. We never receive or store full card numbers.</li>
        <li>Usage records: which AI features you use and how many credits they cost.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To provide the service, including sending your content to our AI provider to generate the results you ask for.</li>
        <li>To manage your subscription and credits.</li>
        <li>To keep the service secure and prevent abuse.</li>
      </ul>
      <h2>Who we share it with</h2>
      <p>Service providers that run JobPilot for us: [HOSTING PROVIDER], Supabase (database and sign-in), [AI PROVIDER] (AI features) and Paystack (payments). We do not sell your data or share your documents with employers.</p>
      <h2>Your choices</h2>
      <p>You can download or delete your data at any time. Deleting your account removes your documents and profile; we keep payment records only as long as the law requires.</p>
      <h2>Changes</h2>
      <p>We&apos;ll tell you by email before material changes take effect. Last updated: [DATE].</p>
    </>
  );
}
