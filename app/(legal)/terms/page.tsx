import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of service</h1>
      <p>These terms govern your use of JobPilot AI, operated by [LEGAL BUSINESS NAME]. Replace the bracketed details before launch.</p>
      <h2>Using JobPilot</h2>
      <ul>
        <li>You must be at least 18 years old, or the age of majority where you live.</li>
        <li>You are responsible for the accuracy of what you put in your CV and applications. Review everything the AI produces before you send it.</li>
        <li>Do not use JobPilot to create false or misleading applications, or to misuse anyone else&apos;s data.</li>
      </ul>
      <h2>AI results</h2>
      <p>AI output can contain mistakes. JobPilot does not guarantee interviews, offers, or that an employer&apos;s tracking system will accept your CV.</p>
      <h2>Job listings</h2>
      <p>Jobs come from employers and partner job boards. We review jobs our team posts, but we can&apos;t guarantee every listing. You apply directly with the employer.</p>
      <h2>Plans, credits and payments</h2>
      <p>Paid plans renew automatically until cancelled. Payments are processed by Paystack and charged in Ghana cedis (GHS); your bank may convert the amount and charge a fee. Credits have no cash value and unused monthly credits expire at the end of each billing period. [REFUND POLICY].</p>
      <h2>Ending your account</h2>
      <p>You can cancel or delete your account at any time. We may suspend accounts that break these terms.</p>
      <h2>Contact</h2>
      <p>[SUPPORT EMAIL]. Last updated: [DATE].</p>
    </>
  );
}
