import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router-dom"
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth"
import { auth, googleProvider } from "@/lib/firebase"
import { CheckCircle2, Mail, Lock, QrCode, ShieldCheck } from "lucide-react"

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
      />
    </svg>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<"signin" | "signup">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function handleGoogle() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await signInWithPopup(auth, googleProvider)
      navigate("/dashboard", { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed")
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === "signin") {
        await signInWithEmailAndPassword(auth, email.trim(), password)
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password)
      }
      navigate("/dashboard", { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed")
    } finally {
      setBusy(false)
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError("Enter your email address first to receive a password reset link.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      await sendPasswordResetEmail(auth, email.trim())
      setNotice("Password reset link sent to your email.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="lg:col-span-5 bg-slate-900 text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                <img
                  src="/logo-mark.png"
                  alt="PrintDesk"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="font-semibold text-base leading-tight">PrintDesk</div>
                <div className="text-xs text-slate-400">by xweet</div>
              </div>
            </div>

            <h1 className="mt-8 text-2xl font-semibold tracking-tight leading-snug">
              Stop receiving customer files on WhatsApp.
            </h1>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Give walk-in customers one permanent counter QR code. Receive PDFs and passport photos directly inside your Windows PrintDesk queue.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <QrCode className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Instant Shop QR &amp; Token Slips</div>
                  <div className="text-xs text-slate-400">Customers scan, select copies &amp; color, and get a #01 token.</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Private 24h Auto-Purge Storage</div>
                  <div className="text-xs text-slate-400">Aadhaar, PAN, and photos are stored privately and purged automatically.</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">15-Day Free Shop Trial Included</div>
                  <div className="text-xs text-slate-400">Sign in to claim your shop URL immediately—no card needed.</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-slate-800 text-xs text-slate-400">
            Powered by your single <span className="text-slate-200 font-medium">xweet-in</span> account
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="max-w-sm w-full mx-auto">
            <h2 className="text-xl font-semibold text-slate-900">
              {mode === "signin" ? "Sign in to your Shop Portal" : "Create your Shop Account"}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === "signin"
                ? "Manage your counter QR, pricing, and 15-day trial."
                : "Get your dedicated customer upload link in 30 seconds."}
            </p>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="mt-6 w-full h-11 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm flex items-center justify-center gap-2.5 transition disabled:opacity-50 cursor-pointer"
            >
              <GoogleIcon />
              Continue with Google
            </button>

            <div className="my-6 flex items-center gap-3 text-xs text-slate-400 uppercase tracking-wider">
              <div className="flex-1 h-px bg-slate-200" />
              <span>or with email</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}
            {notice && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="shop@example.com"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition disabled:opacity-50 cursor-pointer"
              >
                {busy
                  ? "Please wait..."
                  : mode === "signin"
                    ? "Sign In"
                    : "Create Account & Start 15-Day Trial"}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-slate-500">
              {mode === "signin" ? (
                <>
                  New to PrintDesk?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup")
                      setError(null)
                    }}
                    className="text-blue-600 font-medium hover:underline cursor-pointer"
                  >
                    Create shop account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin")
                      setError(null)
                    }}
                    className="text-blue-600 font-medium hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
