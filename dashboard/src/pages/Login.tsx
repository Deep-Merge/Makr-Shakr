import { useEffect, useRef, useState, type FormEvent } from "react";
import { BrandMark } from "../components/BrandMark";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import clsx from "clsx";
import { PHOTOS, Slideshow } from "../components/Slideshow";

const LOGIN_SLIDES = [PHOTOS.gripper, PHOTOS.casino, PHOTOS.cheers, PHOTOS.crowd, PHOTOS.insertcoin];
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles, Loader2, ShieldCheck, Bot, ChartSpline, Workflow } from "lucide-react";
import { AuthError, signIn, useSession } from "../data/auth";
import { sourceOf } from "../data/sources";
import { Toggle } from "../components/ui";

const SAMPLE_ACCOUNTS = [
  { email: "daniel@example.com", name: "Daniel", role: "Owner", color: "#d8b26a" },
  { email: "manager@example.com", name: "Manager", role: "Bar manager", color: "#7fb2f0" },
  { email: "bar@example.com", name: "Bar team", role: "Bar staff", color: "#b3a1f2" },
];

const FEATURES = [
  { icon: Bot, title: "Live robot queue", text: "Every Toast drink, from order to pickup" },
  { icon: ChartSpline, title: "Sales & peak hours", text: "Top cocktails, busy times and daily reports" },
  { icon: Workflow, title: "Menu mapping", text: "Link Toast items to robot recipes, no developer" },
];

const Mark = BrandMark;

export default function Login() {
  const session = useSession();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";
  const sample = sourceOf("users") !== "live";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [caps, setCaps] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  useEffect(() => { emailRef.current?.focus(); }, []);
  if (session) return <Navigate to={next} replace />;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setError(null); setNote(null); setBusy(true);
    try {
      await signIn(email, password, remember);
      nav(next, { replace: true });
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "Sign-in failed. Please try again.");
      setShake((n) => n + 1);
      passRef.current?.select();
    } finally {
      setBusy(false);
    }
  }

  function pick(a: (typeof SAMPLE_ACCOUNTS)[number]) {
    setEmail(a.email); setPassword("demo-pass"); setError(null);
    passRef.current?.focus();
  }

  function magicLink() {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError("Enter your email first, then request a sign-in link."); setShake((n) => n + 1); emailRef.current?.focus(); return; }
    setNote(sample ? "Sign-in links are sent once accounts and email are live (Phase 3). For now, use a sample account below." : `If ${email.trim()} has an account, a sign-in link is on its way.`);
  }

  return (
    <div className="flex min-h-screen bg-ink-950">
      {/* ── Brand side ─────────────────────────────────────────── */}
      <aside className="relative hidden w-[56%] overflow-hidden lg:block">
        <Slideshow slides={LOGIN_SLIDES} interval={6500} indicators />
        <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-black/10 to-ink-950" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/40 to-black/40" />
        <div className="absolute inset-y-0 left-0 w-[78%] bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <div className="brand-hover flex items-center gap-4 login-in" style={{ animationDelay: "40ms" }}>
            <Mark size={78} className="-my-2 -ml-3" animate />
            <div className="leading-none">
              <div className="font-serif text-[44px] font-semibold tracking-[-0.015em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.5)]">Insert<span className="gold-text italic">Coin</span></div>
              <div className="mt-2.5 flex items-center gap-2.5 text-[11.5px] font-semibold uppercase tracking-[0.3em] text-gold-100/75">
                Robotic Cocktail Bar <span className="h-1 w-1 rounded-full bg-gold-300/70" /> Olympia
              </div>
            </div>
          </div>
          <div className="max-w-2xl">
            <p className="login-in flex items-center gap-3 text-[12.5px] font-semibold uppercase tracking-[0.32em] text-gold-300" style={{ animationDelay: "80ms" }}><span className="h-px w-10 bg-gradient-to-r from-transparent to-gold-300/80" />Owner console</p>
            <h2 className="login-in mt-5 font-serif text-[60px] font-semibold leading-[1.0] xl:text-[68px] tracking-[-0.015em] text-white" style={{ animationDelay: "120ms" }}>
              Every pour,<br /><span className="italic text-gold-200">perfectly in view.</span>
            </h2>
            <p className="login-in mt-6 max-w-lg text-[17.5px] leading-relaxed text-ink-100/85" style={{ animationDelay: "160ms" }}>
              Toast orders, the Makr Shakr robot and your bar's numbers — in one calm, beautiful place.
            </p>
            <ul className="mt-10 space-y-5">
              {FEATURES.map((f, i) => (
                <li key={f.title} className="login-in flex items-center gap-4" style={{ animationDelay: `${200 + i * 50}ms` }}>
                  <span className="feature-icon"><f.icon size={21} strokeWidth={1.5} /></span>
                  <span>
                    <span className="block text-[16.5px] font-semibold text-white">{f.title}</span>
                    <span className="mt-0.5 block text-[14.5px] text-ink-300">{f.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center gap-2.5 text-[12.5px] tracking-wide text-ink-300">Powered by <span className="text-gold-200/90">Makr Shakr</span><span className="h-1 w-1 rounded-full bg-ink-500" />Integrated with <span className="text-gold-200/90">Toast</span></div>
        </div>
      </aside>

      {/* ── Form side ──────────────────────────────────────────── */}
      <main className="relative flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(700px 420px at 70% 10%, rgba(216,178,106,0.08), transparent 65%)" }} />
        <div className="relative w-full max-w-[440px]">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <Mark size={56} />
            <div className="font-serif text-[34px] font-semibold text-white">Insert<span className="gold-text italic">Coin</span></div>
          </div>

          <div className="login-in" style={{ animationDelay: "60ms" }}>
            <h1 className="!text-[52px] text-white">Welcome back</h1>
            <p className="mt-3 text-[16px] text-ink-300">Sign in to the InsertCoin console.</p>
          </div>

          <form key={shake} onSubmit={submit} noValidate className={clsx("mt-8 space-y-5", shake > 0 && "login-shake")}>
            <label className="login-in block" style={{ animationDelay: "100ms" }}>
              <span className="label !text-[11.5px]">Email</span>
              <div className="relative mt-2">
                <Mail size={18} strokeWidth={1.6} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
                <input ref={emailRef} type="email" autoComplete="username" inputMode="email" value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }}
                  className={clsx("input !py-3.5 !pl-11 !text-[15.5px]", error && "!border-bad/40")} placeholder="you@insertcoin.bar" />
              </div>
            </label>

            <label className="login-in block" style={{ animationDelay: "130ms" }}>
              <span className="flex items-center justify-between">
                <span className="label !text-[11.5px]">Password</span>
                <button type="button" onClick={() => setNote("Ask the account owner (Daniel or Greg) to reset it. Self-service reset arrives with accounts in Phase 3.")}
                  className="text-[13px] text-ink-300 hover:text-gold-200">Forgot password?</button>
              </span>
              <div className="relative mt-2">
                <Lock size={18} strokeWidth={1.6} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
                <input ref={passRef} type={show ? "text" : "password"} autoComplete="current-password" value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(null); }}
                  onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)}
                  className={clsx("input !py-3.5 !pl-11 !pr-12 !text-[15.5px]", error && "!border-bad/40")} placeholder="••••••••" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-400 hover:bg-white/[0.05] hover:text-ink-100">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {caps && <p className="mt-1.5 text-xs text-warn">Caps Lock is on.</p>}
            </label>

            <div className="login-in flex items-center justify-between" style={{ animationDelay: "160ms" }}>
              <label className="flex cursor-pointer items-center gap-3 text-[15px] text-ink-200">
                <Toggle checked={remember} onChange={setRemember} label="Keep me signed in" />
                Keep me signed in
              </label>
            </div>

            {error && (
              <div role="alert" className="pop-in rounded-xl border border-bad/25 bg-bad/[0.07] px-3.5 py-2.5 text-sm text-bad">{error}</div>
            )}
            {note && !error && (
              <div className="pop-in rounded-xl border border-gold-400/20 bg-gold-400/[0.06] px-3.5 py-2.5 text-sm text-gold-200">{note}</div>
            )}

            <div className="login-in space-y-3 pt-1" style={{ animationDelay: "190ms" }}>
              <button type="submit" disabled={busy} className="btn-primary w-full !py-3.5 text-[16px]">
                {busy ? <><Loader2 size={17} className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight size={17} /></>}
              </button>
              <div className="flex items-center gap-3 py-1 text-[11px] uppercase tracking-[0.2em] text-ink-500">
                <span className="divider" /> or <span className="divider" />
              </div>
              <button type="button" onClick={magicLink} className="btn-ghost w-full !py-3.5 text-[15px]">
                <Sparkles size={17} strokeWidth={1.6} className="text-gold-300" /> Email me a sign-in link
              </button>
            </div>
          </form>

          {sample && (
            <div className="login-in mt-7 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5" style={{ animationDelay: "230ms" }}>
              <div className="flex items-center gap-2 text-[13px] text-ink-300">
                <ShieldCheck size={16} strokeWidth={1.6} className="text-gold-300" />
                <span><span className="font-semibold text-ink-100">Sample mode</span> — pick an account (any password works)</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {SAMPLE_ACCOUNTS.map((a) => (
                  <button key={a.email} type="button" onClick={() => pick(a)}
                    className={clsx("flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3.5 hover:-translate-y-0.5",
                      email === a.email ? "border-gold-400/40 bg-gold-400/[0.07]" : "border-white/[0.06] bg-black/20 hover:border-white/[0.14]")}>
                    <span className="grid h-10 w-10 place-items-center rounded-full font-display text-base font-bold shadow-[0_6px_16px_-6px_rgba(0,0,0,.6)] text-ink-950" style={{ background: a.color }}>{a.name[0]}</span>
                    <span className="text-[14px] font-medium text-ink-100">{a.name}</span>
                    <span className="text-[11.5px] text-ink-400">{a.role}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mt-7 text-center text-[12.5px] text-ink-500">© InsertCoin · Olympia, WA</p>
        </div>
      </main>
    </div>
  );
}
