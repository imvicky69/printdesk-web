import { auth } from "./firebase"

export const API_BASE = (
  import.meta.env.VITE_PRINTDESK_API_BASE ||
  "https://api.xweet.in/v1/printdesk"
).replace(/\/$/, "")

export interface ShopLimits {
  maxFilesPerBatch: number
  maxFileSizeMb: number
  maxBatchSizeMb: number
  maxJobsPerDay: number
  autoPurgeHours: number
}

export interface CounterPricing {
  bwPerPage: number
  colorPerPage: number
  duplexBwPerPage: number
  passportSheet4x6: number
  currency: string
}

export interface PublicShopSummary {
  shopId: string
  slug: string
  shopName: string
  city: string
  isAcceptingJobs: boolean
  shopPaused: boolean
  planExpired: boolean
  limits: ShopLimits
  pricing: CounterPricing
  allowPassportIntake: boolean
  requireCustomerName: boolean
}

export interface OwnerShopPlan {
  planId: string
  planName: string
  status: string
  isTrial: boolean
  isExpired: boolean
  canAcceptCloudUploads: boolean
  daysRemaining: number
  trialStartedAt: string | null
  trialEndsAt: string | null
  currentPeriodEndsAt: string | null
  limits: ShopLimits
}

export interface OwnerShopProfile {
  shopId: string
  ownerUid: string
  ownerEmail: string | null
  shopName: string
  slug: string
  phone: string
  city: string
  isAcceptingJobs: boolean
  dailyTokenDate: string
  dailyTokenSeq: number
  plan: OwnerShopPlan
  limits: ShopLimits
  counterSettings: {
    allowPassportIntake: boolean
    requireCustomerName: boolean
    autoDownloadToLocal: boolean
    pricing: CounterPricing
  }
}

export interface PrintDeskPlan {
  planId: string
  name: string
  priceInr: number
  durationDays: number
  badge: string
  description: string
  limits: ShopLimits
  features: string[]
}

export interface BatchItemInput {
  fileName: string
  mimeType: string
  sizeBytes: number
  intent: "document" | "passport_photo"
  options:
    | {
        copies: number
        colorMode: "grayscale" | "color"
        duplex: boolean
        pageRange: string
      }
    | {
        copies: number
        preset: string
        backdrop: string
      }
}

export interface UploadInitItem {
  itemId: string
  fileName: string
  mimeType: string
  putUrl: string
}

export interface CloudJobRecord {
  jobId: string
  tokenCode: string | null
  customerName: string
  customerNote: string
  status: string
  fileCount: number
  totalBytes: number
  createdAt: string | null
  items: Array<{
    itemId: string
    fileName: string
    mimeType: string
    sizeBytes: number
    intent: "document" | "passport_photo"
    options: Record<string, unknown>
    downloadUrl: string | null
  }>
}

async function getIdTokenOrThrow(): Promise<string> {
  const user = auth.currentUser
  if (!user) throw new Error("Not signed in")
  return user.getIdToken()
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { authRequired?: boolean } = {}
): Promise<T> {
  const { authRequired = false, headers = {}, ...rest } = options
  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  }
  if (authRequired) {
    mergedHeaders.Authorization = `Bearer ${await getIdTokenOrThrow()}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
  })
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean
    error?: string
  } & T

  if (!res.ok || data.ok === false) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number
      needsOnboarding?: boolean
    }
    err.status = res.status
    err.needsOnboarding = Boolean((data as { needsOnboarding?: boolean }).needsOnboarding)
    throw err
  }
  return data
}

export async function fetchPlans(): Promise<PrintDeskPlan[]> {
  const res = await requestJson<{ plans: PrintDeskPlan[] }>("/plans")
  return res.plans
}

export async function fetchPublicShop(slug: string): Promise<PublicShopSummary> {
  const res = await requestJson<{ shop: PublicShopSummary }>(
    `/public/shops/${encodeURIComponent(slug)}`
  )
  return res.shop
}

export async function initCustomerBatchUpload(
  slug: string,
  payload: {
    customerName: string
    customerNote: string
    items: BatchItemInput[]
  }
): Promise<{
  jobId: string
  shopId: string
  expiresInSeconds: number
  uploads: UploadInitItem[]
}> {
  return requestJson(`/public/shops/${encodeURIComponent(slug)}/upload-init`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export function uploadFileWithProgress(
  putUrl: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", putUrl)
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream")

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.round((ev.loaded / ev.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve()
      } else {
        reject(new Error(`Storage upload failed (${xhr.status})`))
      }
    }
    xhr.onerror = () => reject(new Error("Network error uploading file"))
    xhr.send(file)
  })
}

export async function commitCustomerJob(
  slug: string,
  jobId: string
): Promise<{ jobId: string; tokenCode: string; status: string; fileCount: number }> {
  return requestJson(
    `/public/shops/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobId)}/commit`,
    { method: "POST", body: JSON.stringify({}) }
  )
}

export async function fetchMyShop(): Promise<{
  shop: OwnerShopProfile
  stats: { queuedCloudJobs: number }
}> {
  return requestJson("/me/shop", { authRequired: true })
}

export async function bootstrapShop(payload: {
  shopName: string
  slug: string
  city: string
  phone: string
}): Promise<{ shop: OwnerShopProfile; created: boolean }> {
  return requestJson("/shops/bootstrap", {
    method: "POST",
    authRequired: true,
    body: JSON.stringify(payload),
  })
}

export async function updateMyShop(payload: {
  shopName?: string
  slug?: string
  city?: string
  phone?: string
  isAcceptingJobs?: boolean
  counterSettings?: Partial<OwnerShopProfile["counterSettings"]>
}): Promise<{ shop: OwnerShopProfile }> {
  return requestJson("/me/shop", {
    method: "PATCH",
    authRequired: true,
    body: JSON.stringify(payload),
  })
}

export async function fetchMyJobs(status = "all"): Promise<CloudJobRecord[]> {
  const res = await requestJson<{ jobs: CloudJobRecord[] }>(
    `/me/jobs?status=${encodeURIComponent(status)}`,
    { authRequired: true }
  )
  return res.jobs
}

export async function ackMyJob(
  jobId: string,
  status: "downloaded" | "printed" | "cancelled",
  purgeFromCloud = true
): Promise<void> {
  await requestJson(`/me/jobs/${encodeURIComponent(jobId)}/ack`, {
    method: "POST",
    authRequired: true,
    body: JSON.stringify({ status, purgeFromCloud }),
  })
}
