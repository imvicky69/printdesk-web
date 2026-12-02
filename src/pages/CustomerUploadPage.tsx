import { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import {
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Minus,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react"
import {
  commitCustomerJob,
  fetchPublicShop,
  initCustomerBatchUpload,
  uploadFileWithProgress,
  type BatchItemInput,
  type PublicShopSummary,
} from "@/lib/api"

interface QueuedDraftFile {
  localId: string
  file: File
  intent: "document" | "passport_photo"
  copies: number
  colorMode: "grayscale" | "color"
  duplex: boolean
  pageRange: string
  preset: string
  backdrop: string
  progress: number
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function CustomerUploadPage() {
  const { slug = "" } = useParams()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [shop, setShop] = useState<PublicShopSummary | null>(null)
  const [loadingShop, setLoadingShop] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [files, setFiles] = useState<QueuedDraftFile[]>([])
  const [customerName, setCustomerName] = useState("")
  const [customerNote, setCustomerNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [ticket, setTicket] = useState<{
    tokenCode: string
    fileCount: number
    customerName: string
  } | null>(null)

  useEffect(() => {
    let active = true
    setLoadingShop(true)
    setLoadError(null)
    fetchPublicShop(slug)
      .then((s) => {
        if (active) setShop(s)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Shop not found")
      })
      .finally(() => {
        if (active) setLoadingShop(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  const totalMb = useMemo(
    () => files.reduce((acc, f) => acc + f.file.size, 0) / (1024 * 1024),
    [files]
  )

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList || !shop) return
    setSubmitError(null)

    const incoming = Array.from(fileList)
    const maxFiles = shop.limits.maxFilesPerBatch
    const nextList = [...files]

    for (const file of incoming) {
      if (nextList.length >= maxFiles) {
        setSubmitError(`Maximum ${maxFiles} files allowed per batch.`)
        break
      }
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
      const isImg = file.type.startsWith("image/")
      if (!isPdf && !isImg) {
        setSubmitError(`'${file.name}' skipped: only PDF, JPG, PNG, and WEBP are accepted.`)
        continue
      }
      if (file.size > shop.limits.maxFileSizeMb * 1024 * 1024) {
        setSubmitError(`'${file.name}' is larger than ${shop.limits.maxFileSizeMb} MB limit.`)
        continue
      }

      nextList.push({
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        intent: "document",
        copies: 1,
        colorMode: isPdf ? "grayscale" : "color",
        duplex: false,
        pageRange: "all",
        preset: "35x45_IN",
        backdrop: "white",
        progress: 0,
      })
    }

    setFiles(nextList)
  }

  function updateItem(localId: string, patch: Partial<QueuedDraftFile>) {
    setFiles((prev) => prev.map((f) => (f.localId === localId ? { ...f, ...patch } : f)))
  }

  function removeItem(localId: string) {
    setFiles((prev) => prev.filter((f) => f.localId !== localId))
  }

  async function handleSubmit() {
    if (!shop || files.length === 0 || submitting) return
    setSubmitError(null)
    if (shop.requireCustomerName && customerName.trim().length < 2) {
      setSubmitError("Please enter your name for the counter slip.")
      return
    }
    if (totalMb > shop.limits.maxBatchSizeMb) {
      setSubmitError(`Total size exceeds ${shop.limits.maxBatchSizeMb} MB batch limit.`)
      return
    }

    setSubmitting(true)
    try {
      const batchItems: BatchItemInput[] = files.map((f) => {
        const mimeType =
          f.file.type ||
          (f.file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg")
        if (f.intent === "passport_photo") {
          return {
            fileName: f.file.name,
            mimeType,
            sizeBytes: f.file.size,
            intent: "passport_photo",
            options: {
              copies: f.copies,
              preset: f.preset,
              backdrop: f.backdrop,
            },
          }
        }
        return {
          fileName: f.file.name,
          mimeType,
          sizeBytes: f.file.size,
          intent: "document",
          options: {
            copies: f.copies,
            colorMode: f.colorMode,
            duplex: f.duplex,
            pageRange: f.pageRange.trim() || "all",
          },
        }
      })

      const initRes = await initCustomerBatchUpload(shop.slug, {
        customerName: customerName.trim(),
        customerNote: customerNote.trim(),
        items: batchItems,
      })

      await Promise.all(
        initRes.uploads.map((target, idx) => {
          const item = files[idx]
          return uploadFileWithProgress(target.putUrl, item.file, (pct) => {
            updateItem(item.localId, { progress: pct })
          })
        })
      )

      const committed = await commitCustomerJob(shop.slug, initRes.jobId)
      setTicket({
        tokenCode: committed.tokenCode,
        fileCount: committed.fileCount,
        customerName: customerName.trim() || "Walk-in Customer",
      })
      setFiles([])
      setCustomerNote("")
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Upload failed. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingShop) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          Connecting to shop counter...
        </div>
      </div>
    )
  }

  if (loadError || !shop) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-white border border-slate-200 p-1.5 flex items-center justify-center mb-3">
            <img
              src="/logo-mark.png"
              alt="PrintDesk"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Shop Link Unavailable</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {loadError || "Ask the shopkeeper to verify their PrintDesk QR code."}
          </p>
        </div>
      </div>
    )
  }

  if (ticket) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center shadow-sm">
          <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          </div>
          <div className="mt-4 text-xs font-medium uppercase tracking-wider text-slate-500">
            Sent to {shop.shopName}
          </div>
          <div className="mt-2 text-5xl font-bold tracking-tight text-slate-900">
            {ticket.tokenCode}
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Show token <span className="font-semibold text-slate-900">{ticket.tokenCode}</span> at the counter ({ticket.fileCount} {ticket.fileCount === 1 ? "file" : "files"} queued).
          </p>

          <div className="mt-5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center justify-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-slate-400" />
            Private counter upload • Auto-deletes within 24 hours
          </div>

          <button
            type="button"
            onClick={() => setTicket(null)}
            className="mt-6 w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
          >
            Send More Files
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
              <img
                src="/logo-mark.png"
                alt="PrintDesk"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 truncate">
                {shop.shopName}
              </h1>
              <div className="text-xs text-slate-500">
                {shop.city ? `${shop.city} • ` : ""}PrintDesk Counter Upload
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              shop.isAcceptingJobs
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                shop.isAcceptingJobs ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {shop.isAcceptingJobs ? "Ready" : "Paused"}
          </span>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 pt-5 space-y-4">
        {!shop.isAcceptingJobs && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
            {shop.planExpired
              ? "This shop's online counter plan has expired. Please share files directly with the shopkeeper."
              : "This shop counter is temporarily paused. Please check with the desk."}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            handleAddFiles(e.target.files)
            e.target.value = ""
          }}
        />

        <button
          type="button"
          disabled={!shop.isAcceptingJobs || submitting}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            handleAddFiles(e.dataTransfer.files)
          }}
          className="w-full rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-white p-7 text-center transition disabled:opacity-50 cursor-pointer"
        >
          <div className="mx-auto h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Upload className="h-5 w-5" />
          </div>
          <div className="mt-3 text-sm font-semibold text-slate-900">
            Tap to select PDFs or Photos
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Up to {shop.limits.maxFilesPerBatch} files • Max {shop.limits.maxFileSizeMb} MB/file • Total {shop.limits.maxBatchSizeMb} MB
          </div>
        </button>

        {submitError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {submitError}
          </div>
        )}

        {files.length > 0 && (
          <div className="space-y-3">
            {files.map((item) => {
              const isImage = item.file.type.startsWith("image/")
              return (
                <div
                  key={item.localId}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                        {isImage ? (
                          <ImageIcon className="h-4 w-4 text-blue-600" />
                        ) : (
                          <FileText className="h-4 w-4 text-slate-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {item.file.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatBytes(item.file.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => removeItem(item.localId)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {isImage && shop.allowPassportIntake && (
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateItem(item.localId, { intent: "document", copies: 1 })}
                        className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          item.intent === "document"
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600"
                        }`}
                      >
                        Document / Photo Print
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.localId, { intent: "passport_photo", copies: 8 })
                        }
                        className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          item.intent === "passport_photo"
                            ? "bg-white text-blue-700 shadow-xs"
                            : "text-slate-600"
                        }`}
                      >
                        Passport / ID Photo
                      </button>
                    </div>
                  )}

                  {item.intent === "document" ? (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(item.localId, { copies: Math.max(1, item.copies - 1) })
                          }
                          className="p-2 text-slate-600 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold text-slate-800">
                          {item.copies} {item.copies === 1 ? "Copy" : "Copies"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(item.localId, { copies: Math.min(99, item.copies + 1) })
                          }
                          className="p-2 text-slate-600 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="inline-flex border border-slate-200 rounded-lg overflow-hidden text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => updateItem(item.localId, { colorMode: "grayscale" })}
                          className={`px-3 py-1.5 cursor-pointer ${
                            item.colorMode === "grayscale"
                              ? "bg-slate-900 text-white"
                              : "bg-white text-slate-600"
                          }`}
                        >
                          B&amp;W (₹{shop.pricing.bwPerPage})
                        </button>
                        <button
                          type="button"
                          onClick={() => updateItem(item.localId, { colorMode: "color" })}
                          className={`px-3 py-1.5 cursor-pointer ${
                            item.colorMode === "color"
                              ? "bg-blue-600 text-white"
                              : "bg-white text-slate-600"
                          }`}
                        >
                          Color (₹{shop.pricing.colorPerPage})
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateItem(item.localId, { duplex: !item.duplex })}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                          item.duplex
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        Both Sides
                      </button>

                      <input
                        type="text"
                        value={item.pageRange}
                        onChange={(e) => updateItem(item.localId, { pageRange: e.target.value })}
                        placeholder="Pages (all or 1-4)"
                        className="w-28 h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-700"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <select
                        value={item.copies}
                        onChange={(e) =>
                          updateItem(item.localId, { copies: Number(e.target.value) })
                        }
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                      >
                        <option value={4}>4 Photos</option>
                        <option value={8}>8 Photos (4×6 Sheet)</option>
                        <option value={12}>12 Photos</option>
                        <option value={16}>16 Photos</option>
                      </select>

                      <select
                        value={item.preset}
                        onChange={(e) => updateItem(item.localId, { preset: e.target.value })}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                      >
                        <option value="35x45_IN">35 × 45 mm (India / Passport)</option>
                        <option value="51x51_US">2 × 2 in (US / Visa)</option>
                      </select>

                      <select
                        value={item.backdrop}
                        onChange={(e) => updateItem(item.localId, { backdrop: e.target.value })}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                      >
                        <option value="white">White Background</option>
                        <option value="light_blue">Light Blue Background</option>
                        <option value="original">Keep Original</option>
                      </select>
                    </div>
                  )}

                  {submitting && (
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all duration-150"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              )
            })}

            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Your Name {shop.requireCustomerName ? "*" : "(Optional)"}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Note for Shopkeeper (Optional)
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="e.g. Print on glossy paper / Spiral bind"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {files.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 p-3">
          <div className="max-w-xl mx-auto flex items-center gap-3">
            <div className="text-xs text-slate-600">
              <div className="font-semibold text-slate-900">
                {files.length} {files.length === 1 ? "file" : "files"}
              </div>
              <div>{totalMb.toFixed(1)} MB</div>
            </div>
            <button
              type="button"
              disabled={submitting || !shop.isAcceptingJobs}
              onClick={handleSubmit}
              className="flex-1 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading to Counter...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send to Counter
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
