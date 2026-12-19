import Link from "next/link";
import { Logo, buttonClass } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { currentYear } from "@/lib/time";

const FEATURES = [
  { title: "Tailor your CV to each job", body: "Match your real experience to the advert's wording. We never invent jobs, degrees or skills." },
  { title: "Cover letters in minutes", body: "Personal letters built from your CV and the job, in the tone you choose." },
  { title: "Check ATS compatibility", body: "See which keywords you're missing and fix formatting that tracking systems struggle with." },
  { title: "Prepare for interviews", body: "Practise role-specific questions and get feedback on your answers." },
  { title: "Find jobs worldwide", body: "Browse new roles across countries, then tailor your application in one click." },
  { title: "Track every application", body: "Deadlines, interviews and follow-ups in one place." },
];

const FAQ = [
  { q: "Will JobPilot make things up on my CV?", a: "No. Tailoring only rewords and reorders what you've entered. If a job asks for something your CV doesn't show, we tell you instead of adding it." },
  { q: "Does an ATS check guarantee an interview?", a: "No. Employers use different systems and rules. The check shows how well your wording matches an advert so you can improve it." },
  { q: "Who can see my documents?", a: "Only you. Your CVs and letters are private to your account." },
];

export default async function HomePage() {
  const user = await getUser();
  return (
    <div className="bg-white">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="JobPilot AI home"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-2">
          {user ? (
            <Link href="/dashboard" className={buttonClass("primary")}>Go to dashboard</Link>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost")}>Sign in</Link>
              <Link href="/register" className={buttonClass("primary")}>Get started</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto flex max-w-[1180px] flex-col items-start gap-6 px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">For job seekers in the US, UK and beyond</span>
          <h1 className="max-w-3xl text-[44px] font-bold leading-[1.08] sm:text-[60px]">Your Next Career Move Starts Here.</h1>
          <p className="max-w-2xl text-lg leading-8 text-ink-soft">
            Create stronger CVs, tailor applications and prepare for interviews with your personal AI career assistant.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className={buttonClass("primary", "h-12 px-6 text-[15px]")}>Get started free</Link>
            <a href="#how-it-works" className={buttonClass("secondary", "h-12 px-6 text-[15px]")}>See how it works</a>
          </div>
          <p className="text-sm text-muted">10 free credits when you sign up. No card needed.</p>
        </section>

        <section aria-labelledby="features" className="bg-canvas py-20">
          <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
            <h2 id="features" className="mb-10 text-3xl font-bold">Everything you need for your next application</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-2xl border border-line bg-white p-6">
                  <h3 className="mb-2 text-[17px] font-bold">{f.title}</h3>
                  <p className="text-sm leading-6 text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how" className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8">
          <h2 id="how" className="mb-10 text-3xl font-bold">How it works</h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {["Add your CV or build one with us.", "Paste a job advert or pick one from Find jobs.", "Get a tailored CV, cover letter and interview prep for that job."].map((s, i) => (
              <li key={s} className="flex flex-col gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{i + 1}</span>
                <p className="text-[15px] leading-7 text-ink-soft">{s}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="faq" className="bg-canvas py-20">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 id="faq" className="mb-8 text-3xl font-bold">Questions</h2>
            <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-white px-6">
              {FAQ.map((f) => (
                <details key={f.q} className="py-4">
                  <summary className="cursor-pointer font-semibold">{f.q}</summary>
                  <p className="pt-3 text-sm leading-6 text-ink-soft">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm text-muted sm:px-8">
        <span>© {currentYear()} JobPilot AI</span>
        <nav aria-label="Legal" className="flex gap-4">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}
