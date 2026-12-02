import { useEffect, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { signOut, type User } from "firebase/auth"
import { QRCodeSVG } from "qrcode.react"
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react"
import { auth } from "@/lib/firebase"
import {
  bootstrapShop,
  fetchMyJobs,
  fetchMyShop,
  fetchPlans,
  updateMyShop,
  type CloudJobRecord,
  type OwnerShopProfile,
  type PrintDeskPlan,
} from "@/lib/api"

interface DashboardPageProps {
  user: User
}

function slugifySuggestion(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
}

export function DashboardPage({ user }: DashboardPageProps) {
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)
  const [shop, setShop] = useState<OwnerShopProfile | null>(null)
  const [jobs, setJobs] = useState<CloudJobRecord[]>([])
  const [plans, setPlans] = useState<PrintDeskPlan[]>([])
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Onboarding fields
  const [newShopName, setNewShopName] = useState("")
  const [newSlug, setNewSlug] = useState("")
  const [newCity, setNewCity] = useState("")
  const [newPhone, setNewPhone] = useState("")
  const [creating, setCreating] = useState(false)

  // Editable shop fields
  const [editShopName, setEditShopName] = useState("")
  const [editSlug, setEditSlug] = useState("")
  const [editBwPrice, setEditBwPrice] = useState("2")
  const [editColorPrice, setEditColorPrice] = useState("10")
  const [editPassportPrice, setEditPassportPrice] = useState("40")
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  async function loadShopState() {
    setLoading(true)
    setError(null)
    try {
      const [plansRes, shopRes] = await Promise.all([fetchPlans(), fetchMyShop()])
      setPlans(plansRes)
      setShop(shopRes.shop)
      setEditShopName(shopRes.shop.shopName)
      setEditSlug(shopRes.shop.slug)
      setEditBwPrice(String(shopRes.shop.counterSettings.pricing.bwPerPage))
      setEditColorPrice(String(shopRes.shop.counterSettings.pricing.colorPerPage))
      setEditPassportPrice(String(shopRes.shop.counterSettings.pricing.passportSheet4x6))
      setNeedsOnboarding(false)

      const recentJobs = await fetchMyJobs("all")
      setJobs(recentJobs)
    } catch (err) {
      const typed = err as Error & { needsOnboarding?: boolean }
      if (typed.needsOnboarding) {
        setNeedsOnboarding(true)
        const baseName = user.displayName ? `${user.displayName}'s Print Shop` : ""
        setNewShopName(baseName)
        setNewSlug(slugifySuggestion(baseName))
      } else {
        setError(typed.message || "Failed to load shop profile")
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShopState()
  }, [user.uid])

  async function handleBootstrap(e: FormEvent) {
    e.preventDefault()
    setCreating(true)
    setError(null)
    try {
      await bootstrapShop({
        shopName: newShopName.trim(),
        slug: newSlug.trim(),
        city: newCity.trim(),
        phone: newPhone.trim(),
      })
      await loadShopState()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create shop")
    } finally {
      setCreating(false)
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault()
    if (!shop) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const res = await updateMyShop({
        shopName: editShopName.trim(),
        slug: editSlug.trim(),
        counterSettings: {
          ...shop.counterSettings,
          pricing: {
            ...shop.counterSettings.pricing,
            bwPerPage: Number(editBwPrice) || 2,
            colorPerPage: Number(editColorPrice) || 10,
            passportSheet4x6: Number(editPassportPrice) || 40,
          },
        },
      })
      setShop(res.shop)
      setNotice("Shop settings updated.")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  async function toggleAcceptingJobs() {
    if (!shop) return
    try {
      const res = await updateMyShop({ isAcceptingJobs: !shop.isAcceptingJobs })
      setShop(res.shop)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status")
    }
  }

  async function handleSignOut() {
    await signOut(auth)
    navigate("/login", { replace: true })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Loading PrintDesk Portal...
        </div>
      </div>
    )
  }

  const publicUrl = shop ? `${window.location.origin}/s/${shop.slug}` : ""

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
              <img
                src="/logo-mark.png"
                alt="PrintDesk"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">PrintDesk by xweet</div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-8">
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {notice}
          </div>
        )}

        {needsOnboarding ? (
          <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-7 shadow-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              15-Day Free Shop Trial
            </div>
            <h1 className="mt-3 text-xl font-semibold text-slate-900">
              Set up your Print Shop
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create your permanent customer upload link and connect it to Windows PrintDesk.
            </p>

            <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Shop Name *
                </label>
                <input
                  required
                  minLength={2}
                  value={newShopName}
                  onChange={(e) => {
                    setNewShopName(e.target.value)
                    setNewSlug(slugifySuggestion(e.target.value))
                  }}
                  placeholder="e.g. Sharma Cyber & Prints"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Shop QR Link Slug *
                </label>
                <div className="flex items-center rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                  <span className="px-3 text-xs text-slate-500 border-r border-slate-200">
                    /s/
                  </span>
                  <input
                    required
                    minLength={3}
                    value={newSlug}
                    onChange={(e) => setNewSlug(slugifySuggestion(e.target.value))}
                    placeholder="sharma-prints"
                    className="flex-1 h-10 px-3 bg-white text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    City (Optional)
                  </label>
                  <input
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="e.g. Patna"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Phone (Optional)
                  </label>
                  <input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+91..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
              >
                {creating ? "Creating Shop..." : "Create Shop & Start 15-Day Trial"}
              </button>
            </form>
          </div>
        ) : (
          shop && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-6">
                {/* Plan / Trial Banner */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {shop.plan.planName}
                      </span>
                      <span className="text-xs text-slate-500">Shop ID: {shop.shopId}</span>
                    </div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">
                      {shop.plan.isExpired
                        ? "Trial Expired — Renew Plan to Resume Cloud QR Intake"
                        : `${shop.plan.daysRemaining} days remaining on your ${shop.plan.isTrial ? "15-day free trial" : "active plan"}`}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Batch limits: {shop.limits.maxFilesPerBatch} files • {shop.limits.maxFileSizeMb} MB/file • Auto-purged in {shop.limits.autoPurgeHours}h
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={toggleAcceptingJobs}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      shop.isAcceptingJobs
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {shop.isAcceptingJobs ? "Counter Open (Online)" : "Counter Paused"}
                  </button>
                </div>

                {/* Shop Config */}
                <form
                  onSubmit={handleSaveSettings}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">
                      Counter Profile &amp; Pricing
                    </h2>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Shop Name
                      </label>
                      <input
                        value={editShopName}
                        onChange={(e) => setEditShopName(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Counter Link Slug
                      </label>
                      <input
                        value={editSlug}
                        onChange={(e) => setEditSlug(slugifySuggestion(e.target.value))}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        B&amp;W ₹ / Page
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editBwPrice}
                        onChange={(e) => setEditBwPrice(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Color ₹ / Page
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editColorPrice}
                        onChange={(e) => setEditColorPrice(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Passport 4×6 ₹
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editPassportPrice}
                        onChange={(e) => setEditPassportPrice(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                </form>

                {/* Recent Cloud Jobs */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-slate-900">
                      Recent Cloud Counter Submissions
                    </h2>
                    <button
                      type="button"
                      onClick={loadShopState}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh
                    </button>
                  </div>

                  {jobs.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500">
                      No customer QR uploads yet. Scan your QR code on the right to test!
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {jobs.map((job) => (
                        <div key={job.jobId} className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-slate-900">
                                {job.tokenCode || "#--"}
                              </span>
                              <span className="text-sm text-slate-700">{job.customerName}</span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {job.fileCount} {job.fileCount === 1 ? "file" : "files"}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {job.items.map((i) => i.fileName).join(", ")}
                            </div>
                          </div>
                          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 capitalize">
                            {job.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Plans Overview */}
                {plans.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-2xl p-6">
                    <h2 className="text-base font-semibold text-slate-900 mb-4">
                      Shop Plans
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {plans.map((p) => {
                        const isCurrent = shop.plan.planId === p.planId
                        return (
                          <div
                            key={p.planId}
                            className={`rounded-xl border p-4 ${
                              isCurrent ? "border-blue-600 bg-blue-50/40" : "border-slate-200"
                            }`}
                          >
                            <div className="text-xs font-semibold text-blue-700">{p.badge}</div>
                            <div className="mt-1 font-semibold text-slate-900">{p.name}</div>
                            <div className="mt-1 text-xl font-bold text-slate-900">
                              ₹{p.priceInr}
                              <span className="text-xs font-normal text-slate-500">
                                /{p.durationDays}d
                              </span>
                            </div>
                            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                              {p.features.map((feat) => (
                                <li key={feat}>• {feat}</li>
                              ))}
                            </ul>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Counter QR Poster */}
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
                  <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                    Customer Counter QR
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">{shop.shopName}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Scan to upload PDFs &amp; Passport Photos directly to desk
                  </p>

                  <div className="mt-5 inline-flex p-4 rounded-2xl border border-slate-200 bg-white">
                    <QRCodeSVG value={publicUrl} size={184} level="M" />
                  </div>

                  <div className="mt-4 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 break-all">
                    {publicUrl}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(publicUrl)
                        setCopied(true)
                        setTimeout(() => setCopied(false), 1800)
                      }}
                      className="h-9 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied" : "Copy Link"}
                    </button>
                    <Link
                      to={`/s/${shop.slug}`}
                      className="h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Page
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )
        )}
      </main>
    </div>
  )
}
